<script lang="ts">
    import { onMount, tick } from "svelte";
    import { delegationRequest, fields, levels, todayInMexico, yearsEarlier } from "$lib/registration/delegations";
    import type { RegistrationStatus } from "$lib/registration/delegations";
    import RegistrationPage from "$lib/components/RegistrationPage.svelte";

    type Person = Record<string, string>;
    type Preference = { committee: string; ids: string[] };
    const steps = ["Modalidad", "Participantes", "Preferencias", "Pago y revisión"];
    const participantGroups = [
        { title: "Datos personales y escolares", fields: fields.slice(0, 7) },
        { title: "Contacto de emergencia", fields: fields.slice(7, 10) },
        { title: "Accesibilidad y salud", fields: fields.slice(10) },
    ];
    const empty = (): Person => Object.fromEntries([...fields.map(([key]) => [key, ""]), ["otherLevel", ""]]);
    const messages: Record<string, string> = {
        invalid_codes: "Verifique que los códigos estén vigentes. En una codelegación, deben ser distintos y corresponder a la misma delegación oficial.",
        invalid_receipt: "Adjunte un archivo válido en formato PDF, JPG, PNG o WEBP de hasta 10 MB.",
        receipt_required: "Verifique si corresponde adjuntar un comprobante de pago.",
        preferences_changed: "El catálogo se actualizó. Revise las preferencias seleccionadas.",
        review_changed: "Las condiciones del registro se actualizaron. Revise la información antes de volver a enviar la solicitud.",
        ineligible: "Verifique que la fecha de nacimiento de cada participante cumpla el requisito de edad.",
        invalid_field: "Complete o corrija los datos de cada participante.",
        invalid_submission: "Revise los datos y las aceptaciones requeridas antes de volver a enviar la solicitud.",
        guardian_required: "Confirme la autorización de la madre, el padre o la persona tutora.",
        rate_limited: "Se alcanzó el límite de intentos. Vuelva a intentarlo en un minuto.",
        key_conflict: "Es posible que la solicitud anterior ya se haya recibido. Consulte con Finanzas antes de presentar otra.",
        closed: "El Comité Organizador cerró el registro de delegaciones.",
    };
    let step = $state(0);
    let people = $state(1);
    let official = $state(false);
    let responsible = $state(0);
    let participants = $state([empty(), empty()]);
    let codes = $state(["", ""]);
    let verifiedCodes = $state(["", ""]);
    let preferences = $state<Preference[]>([]);
    let status = $state<RegistrationStatus>();
    let busy = $state(true);
    let available = $state(false);
    let error = $state("");
    let reviewNotice = $state("");
    let title = $state<HTMLElement>();
    let errorBox = $state<HTMLElement>();
    let rules = $state(false);
    let privacy = $state(false);
    let accuracy = $state(false);
    let medical = $state(false);
    let guardian = $state(false);
    let receipt = $state<File>();
    let result = $state<{ folio: string; waitlisted: boolean }>();
    let pending: { key: string; body: FormData } | undefined = $state();
    const waiting = $derived(status?.open && !status.hasCapacity);
    const options = $derived(status?.open ? status.options : []);
    const committees = $derived([...new Set(options.map(option => option.committee))]);
    const minor = $derived(participants.slice(0, people).some(person =>
        person.birthDate && person.birthDate > yearsEarlier(todayInMexico(), 18)));
    const ageLimit = $derived(status?.open ? yearsEarlier(status.startsOn, 12) : "");
    const optionsFor = (committee: string) => options.filter(option => option.committee === committee);
    const paymentRequired = $derived(!official && !waiting);
    const money = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

    async function load() {
        const next: RegistrationStatus = await delegationRequest("status?people=" + people);
        const before = status;
        status = next;
        available = true;
        if (!next.open) {
            receipt = undefined;
            return;
        }
        if (before?.open && (before.rulesVersion !== next.rulesVersion || before.privacyVersion !== next.privacyVersion ||
            before.consentVersion !== next.consentVersion)) {
            rules = privacy = medical = guardian = false;
        }
        if (!next.hasCapacity) receipt = undefined;
        const valid = preferences.flatMap(choice => {
            const options = next.options.filter(option => option.committee === choice.committee);
            return options.length ? [{ committee: choice.committee,
                ids: choice.ids.filter(id => options.some(option => option.id === id)) }] : [];
        });
        preferences = Array.from({ length: Math.min(3, new Set(next.options.map(option => option.committee)).size) },
            (_, index) => valid[index] ?? { committee: "", ids: [] });
    }

    async function run(action: () => Promise<void>) {
        if (busy && available) return;
        error = "";
        busy = true;
        try { await action(); } catch (failure) {
            const code = failure instanceof Error ? failure.message : "";
            error = messages[code] ?? "El servicio de registro no está disponible en este momento. Vuelva a intentarlo.";
            await tick();
            errorBox?.focus();
        } finally { busy = false; }
    }

    onMount(() => { void run(load); });

    async function go(next: number) {
        step = next;
        await tick();
        title?.focus();
    }

    async function lookup(index: number) {
        const code = codes[index];
        if (verifiedCodes[index] === code) return;
        const person = participants[index];
        const lookup = await delegationRequest("code", {
            method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }),
        });
        const parts = String(lookup.name).trim().split(/\s+/);
        person.firstName = parts.slice(0, parts.length > 2 ? parts.length - 2 : 1).join(" ");
        person.lastName = parts.slice(parts.length > 2 ? parts.length - 2 : 1).join(" ");
        verifiedCodes[index] = code;
    }

    function setCommittee(index: number, committee: string) {
        preferences[index] = { committee, ids: [] };
    }

    function validPreferences() {
        return preferences.every(choice => choice.committee &&
            choice.ids.filter(Boolean).length === Math.min(3, optionsFor(choice.committee).length));
    }

    async function advance(event: SubmitEvent) {
        event.preventDefault();
        await run(async () => {
            if (step === 0) {
                await load();
                if (status?.open) await go(1);
            } else if (step === 1) {
                for (const person of participants.slice(0, people)) {
                    if (!person.birthDate || person.birthDate >= ageLimit || person.birthDate > todayInMexico())
                        throw new Error("ineligible");
                }
                if (official && (verifiedCodes.slice(0, people).some((code, index) => !code || code !== codes[index]) ||
                    new Set(codes.slice(0, people)).size !== people)) throw new Error("invalid_codes");
                await go(2);
            } else if (step === 2) {
                await load();
                if (!status?.open) return;
                if (!validPreferences()) throw new Error("preferences_changed");
                await go(3);
            } else {
                await submit();
            }
        });
    }

    async function submit() {
        if (!status?.open || !validPreferences()) throw new Error("preferences_changed");
        if (paymentRequired && (!receipt || !status.amount)) throw new Error("receipt_required");
        if (!pending) {
            const body = new FormData();
            body.set("payload", JSON.stringify({
                participants: participants.slice(0, people), codes: official ? codes.slice(0, people) : [],
                preferences, responsible: people === 1 ? 0 : responsible, startsOn: status.startsOn,
                waitlisted: waiting, amount: status.amount, rulesVersion: status.rulesVersion,
                privacyVersion: status.privacyVersion, consentVersion: status.consentVersion,
                rules, privacy, accuracy, medicalConsent: medical, guardian,
            }));
            if (paymentRequired && receipt) body.set("receipt", receipt);
            pending = { key: crypto.randomUUID(), body };
        }
        try {
            result = await delegationRequest("submit", {
                method: "POST", headers: { "Idempotency-Key": pending.key }, body: pending.body,
            });
            pending = undefined;
            await tick();
            title?.focus();
        } catch (failure) {
            const code = failure instanceof Error ? failure.message : "";
            if (["review_changed", "preferences_changed", "closed", "invalid_codes", "invalid_field",
                "invalid_receipt", "receipt_required", "invalid_submission", "ineligible", "guardian_required"].includes(code)) {
                pending = undefined;
                if (["review_changed", "preferences_changed", "closed"].includes(code)) {
                    await load();
                    reviewNotice = messages[code];
                    if (status?.open) await go(validPreferences() ? 3 : 2);
                } else if (["invalid_codes", "invalid_field", "ineligible"].includes(code)) {
                    await go(1);
                }
            }
            throw failure;
        }
    }
</script>

<RegistrationPage title="Registro de delegaciones">
    {#if error}<p class="message problem" role="alert" tabindex="-1" bind:this={errorBox}>{error}</p>{/if}
    {#if result}
        <h2 tabindex="-1" bind:this={title}>Solicitud recibida</h2>
        <p>Folio de la solicitud <strong class="folio">{result.folio}</strong>. Conserve este folio para cualquier consulta con Finanzas.</p>
        {#if result.waitlisted}<p class="message">La solicitud se registró en la lista de espera.</p>{/if}
        <p>El acuse de recibo se enviará a la persona que presentó la solicitud. El Comité Organizador comunicará la asignación una vez confirmada.</p>
        <a href="/registro/">Volver a convocatorias</a>
    {:else if !available}
        {#if busy}<p role="status">Consultando el registro…</p>
        {:else}<button onclick={() => run(load)}>Reintentar</button>{/if}
    {:else if !status?.open}
        <h2>Registro de delegaciones cerrado</h2>
        <a href="/registro/">Volver a convocatorias</a>
    {:else}
        {#key step}
            <ol class="registration-progress" aria-label="Progreso del registro" role="list">
                {#each steps as name, index (name)}
                    <li aria-current={index === step ? "step" : undefined}>
                        <span class="step-number">{index + 1}</span>
                        <span>{name}</span>
                    </li>
                {/each}
            </ol>
        {/key}
        <h2 tabindex="-1" bind:this={title}>{step === 1 ? (people === 1 ? "Datos del participante" : "Datos de los participantes") : steps[step]}</h2>
        {#if reviewNotice}<p class="message" role="status">{reviewNotice}</p>{/if}
        {#if waiting && step >= 2}
            <p class="message" role="status">Actualmente no hay cupo para la modalidad seleccionada. Si se envía el formulario, la solicitud quedará en lista de espera.
                {official ? "El pago colectivo seguirá acreditado." : "En esta etapa no se requiere pago ni comprobante. Finanzas se pondrá en contacto si se libera una plaza."}</p>
        {/if}
        {#if pending}
            <p>Si el envío se interrumpió, vuelva a enviar la misma solicitud para recuperar el folio.</p>
            <button disabled={busy} onclick={() => run(submit)}>Reintentar envío</button>
        {:else}
            <form onsubmit={advance}>
                <fieldset disabled={busy}>
                    {#if step === 0}
                        <div class="grid form-card">
                            <label>Modalidad de participación
                                <select bind:value={people}><option value={1}>Individual</option><option value={2}>Codelegación</option></select>
                            </label>
                            <label>Tipo de inscripción
                                <select bind:value={official}><option value={false}>Independiente</option><option value={true}>Delegación oficial</option></select>
                            </label>
                        </div>
                    {:else if step === 1}
                        <p class="intro">Para participar, se requiere cursar la secundaria o un nivel educativo superior y haber cumplido 12 años a más tardar el día anterior al inicio del Modelo.</p>
                        {#each participants.slice(0, people) as person, index (index)}
                            <fieldset class="form-card">
                                <legend>{people === 1 ? "Participante" : `Participante ${index + 1}`}</legend>
                                {#if official}
                                    <label>Código individual
                                        <input required maxlength="128" autocomplete="off" bind:value={codes[index]}
                                            onchange={() => { if (/^[A-Za-z0-9_-]{16,128}$/.test(codes[index])) void run(() => lookup(index)); }} />
                                    </label>
                                    <button class="secondary" type="button" onclick={() => run(() => lookup(index))}>Validar código</button>
                                    {#if verifiedCodes[index] && verifiedCodes[index] === codes[index]}<p role="status">Código validado. Si el nombre requiere una corrección, edítelo en los campos correspondientes.</p>{/if}
                                {/if}
                                {#each participantGroups as group (group.title)}
                                    <div class="field-group">
                                        <h3>{group.title}</h3>
                                        <div class="grid">
                                            {#each group.fields as [key, label, type] (key)}
                                                <label>{label}
                                                    {#if type === "select"}
                                                        <select bind:value={person[key]} required>
                                                            <option value="">Seleccione una opción</option>
                                                            {#each levels as option (option)}
                                                                <option value={option}>{option}</option>
                                                            {/each}
                                                        </select>
                                                    {:else if type === "textarea"}
                                                        <textarea bind:value={person[key]} placeholder="Indique NA si no corresponde" maxlength="1000" required></textarea>
                                                    {:else}
                                                        <input {type} bind:value={person[key]} maxlength="1000" required />
                                                    {/if}
                                                </label>
                                                {#if key === "level" && person.level === "Otro equivalente"}
                                                    <label>Nombre del nivel educativo<input bind:value={person.otherLevel} maxlength="1000" required /></label>
                                                {/if}
                                            {/each}
                                        </div>
                                    </div>
                                {/each}
                            </fieldset>
                        {/each}
                        {#if people === 2}
                            <label>Persona responsable de la solicitud y de recibir las notificaciones
                                <select bind:value={responsible}><option value={0}>Participante 1</option><option value={1}>Participante 2</option></select>
                            </label>
                        {/if}
                    {:else if step === 2}
                        {#if committees.length === 0}
                            <p>Actualmente no hay comités disponibles para la selección. El Comité Organizador revisará la solicitud manualmente.</p>
                        {:else}
                            <p>Indique los comités en orden de preferencia y seleccione hasta tres representaciones por comité.</p>
                            {#each preferences as choice, index (index)}
                                <fieldset class="form-card">
                                    <legend>Preferencia {index + 1}</legend>
                                    <label>Comité
                                        <select value={choice.committee} required onchange={event => setCommittee(index, event.currentTarget.value)}>
                                            <option value="">Seleccione un comité</option>
                                            {#each committees as committee (committee)}
                                                <option value={committee} disabled={preferences.some((other, j) => j !== index && other.committee === committee)}>{committee}</option>
                                            {/each}
                                        </select>
                                    </label>
                                    {#each optionsFor(choice.committee).slice(0, 3) as _, rank (rank)}
                                        <label>Representación {rank + 1}
                                            <select value={choice.ids[rank] ?? ""} required
                                                onchange={event => { choice.ids[rank] = event.currentTarget.value; }}>
                                                <option value="">Seleccione una representación</option>
                                                {#each optionsFor(choice.committee) as option (option.id)}
                                                    <option value={option.id} disabled={choice.ids.some((id, j) => j !== rank && id === option.id)}>{option.name}</option>
                                                {/each}
                                            </select>
                                        </label>
                                    {/each}
                                </fieldset>
                            {/each}
                        {/if}
                    {:else}
                        <div class="form-card">
                            <h3>Resumen</h3>
                            <p>{people === 1 ? "Individual" : "Codelegación"} · {official ? "Delegación oficial" : "Independiente"}</p>
                            <ul>
                                {#each participants.slice(0, people) as person, index (index)}
                                    <li>{person.firstName} {person.lastName}{index === (people === 1 ? 0 : responsible) ? " · Recibe el acuse" : ""}</li>
                                {/each}
                                {#each preferences as choice (choice.committee)}
                                    <li>{choice.committee} · {choice.ids.map(id => optionsFor(choice.committee).find(option => option.id === id)?.name).join(", ")}</li>
                                {/each}
                            </ul>
                            {#if paymentRequired}
                                {#if status.amount}
                                    <p>Importe de la inscripción <strong>{money.format(status.amount / 100)} MXN</strong></p>
                                    <p class="instructions">{status.instructions}</p>
                                    <label>Comprobante de pago
                                        <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" required={!receipt}
                                            onchange={event => { receipt = event.currentTarget.files?.[0]; }} />
                                    </label>
                                    <p>{receipt?.name ?? "PDF, JPG, PNG o WEBP de hasta 10 MB."}</p>
                                {:else}
                                    <p>La tarifa aún no está disponible. Para más información, consulte a <a href={"mailto:" + status.financeEmail}>Finanzas</a>.</p>
                                {/if}
                            {/if}
                            <div class="checks">
                                <label><input type="checkbox" bind:checked={rules} required />Acepto el <a href={status.rulesUrl} target="_blank" rel="noopener">reglamento</a>.</label>
                                <label><input type="checkbox" bind:checked={privacy} required />Acepto el <a href={status.privacyUrl} target="_blank" rel="noopener">aviso de privacidad</a>.</label>
                                <label><input type="checkbox" bind:checked={accuracy} required />Confirmo que los datos son correctos.</label>
                                <label><input type="checkbox" bind:checked={medical} required />{status.medicalConsent}</label>
                                {#if minor}<label><input type="checkbox" bind:checked={guardian} required />{status.guardianConsent}</label>{/if}
                            </div>
                        </div>
                    {/if}
                    <div class="actions">
                        {#if step > 0}<button type="button" class="secondary" onclick={() => go(step - 1)}>Atrás</button>{/if}
                        <button type="submit" disabled={step === 3 && paymentRequired && !status.amount}>{step === 3 ? "Enviar inscripción" : "Continuar"}</button>
                    </div>
                </fieldset>
            </form>
        {/if}
        {#if busy}<p role="status">Procesando…</p>{/if}
    {/if}
</RegistrationPage>

<style>
    .registration-progress {
        list-style: none; margin: 0 0 1.75rem; padding: .3rem;
        display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: .25rem;
        border: 1px solid var(--form-line); border-radius: .75rem; background: var(--form-paper);
    }
    .registration-progress li {
        display: flex; align-items: center; justify-content: center; gap: .5rem;
        min-height: 2.65rem; padding: .35rem .3rem; border-radius: .5rem;
        color: var(--form-muted); font-size: .8rem; font-weight: 700; line-height: 1.25;
    }
    .registration-progress [aria-current="step"] { background: var(--brand-indigo); color: white; }
    .step-number {
        display: grid; place-items: center; flex: none; width: 1.5rem; height: 1.5rem;
        border-radius: 50%; background: #e9e6f2; color: var(--brand-indigo); font-size: .75rem;
    }
    [aria-current="step"] .step-number { background: var(--brand-yellow); }
    .field-group + .field-group { border-top: 1px solid var(--form-line); margin-top: 1rem; padding-top: 1rem; }
    .field-group h3 { color: var(--brand-indigo); font-size: .95rem; margin: 0 0 .4rem; }
    @media (max-width: 560px) {
        .registration-progress { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .registration-progress li { justify-content: start; padding-inline: .5rem; }
    }
</style>

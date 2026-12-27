<script lang="ts">
    import { onMount, tick } from "svelte";
    import type { Iso2 } from "intl-tel-input";
    import { money, paymentChanged } from "#lib/registration/status.ts";
    import { receiptHint, validateReceipt } from "#lib/registration/validation.ts";
    import { facultyApi, facultyStatus, validFacultyStatus, type FacultyStatus } from "#lib/registration/faculty.ts";
    import type { Confirmation } from "#lib/registration/submission.ts";
    import RegistrationReceipt, { fileDescription } from "#lib/components/RegistrationReceipt.svelte";
    import RegistrationConsent from "#lib/components/RegistrationConsent.svelte";
    import RegistrationFolio from "#lib/components/RegistrationFolio.svelte";
    import { formatPhone } from "#lib/actions/intlPhone.ts";
    import RegistrationPhone from "#lib/components/RegistrationPhone.svelte";
    import { fieldValidation, focusField, showServerError, validateForm, validDraftFields, validPhoneCountry } from "#lib/registration/fieldValidation.ts";
    import RegistrationPrivacy from "#lib/components/RegistrationPrivacy.svelte";
    import RegistrationPage from "#lib/components/RegistrationPage.svelte";

    const fields = [
        ["firstName", "Nombre(s)", "text", "given-name"], ["lastName", "Apellido(s)", "text", "family-name"],
        ["email", "Correo electrónico", "email", "email", "ejemplo@dominio.com"], ["phone", "Número de celular", "tel", "tel"],
        ["institution", "Nombre completo de la institución o agrupación", "text", "organization", "Ejemplo: Escuela Modelo"], ["position", "Cargo", "text", "organization-title"]
    ] as const;
    const messages: Record<string, string> = {
        invalid_folio: "Revisa el folio que recibiste en el acuse de alta.",
        get invalid_receipt() { return status?.open ? "Adjunta un archivo " + receiptHint(status.requirements) : "Revisa tu comprobante."; },
        invalid_roster: "Completa el nombre de cada integrante.",
        invalid_contact: "Revisa los datos de contacto.",
        invalid_submission: "Revisa los datos y la aceptación del reglamento antes de volver a enviar la solicitud.",
        upload_failed: "No se pudo guardar el comprobante. Vuelve a intentarlo.",
        submission_rejected: "No se registró tu solicitud. Revisa los datos antes de volver a enviarla.",
        too_large: "El envío supera el tamaño permitido. Revisa el archivo adjunto."
    };
    let status = $state<FacultyStatus>();
    let loading = $state(false);
    let loadFailed = $state(false);
    let kind = $state<"initial" | "expansion">("initial");
    const emptyContact = () => Object.fromEntries(fields.map(([key]) => [key, ""]));
    const emptyMember = () => ({ firstName: "", lastName: "" });
    const emptyRoster = (length: number) => Array.from({ length }, emptyMember);
    const fullName = (member: ReturnType<typeof emptyMember>) => (member.firstName + " " + member.lastName).trim();
    let contact = $state<Record<string, string>>(emptyContact());
    let phoneCountry = $state<Iso2>();
    let folio = $state("");
    let roster = $state(emptyRoster(0));
    let receiptFiles = $state<FileList>();
    let receiptRevision = $state(0);
    const receipt = $derived(receiptFiles?.[0]);
    let accepted = $state(false);
    let reviewing = $state(false);
    let sending = $state(false);
    let error = $state("");
    let received = $state<Confirmation>();
    let heading = $state<HTMLElement>();
    let errorBox = $state<HTMLElement>();
    const minimum = $derived(status?.open
        ? (kind === "initial" ? status.requirements.minRosterSize : status.requirements.minExpansionSize)
        : 0);
    const total = $derived(status?.open ? money.format(status.unitAmount * roster.length / 100) : "");

    function snapshot() {
        if (kind === "initial" && !Object.values(contact).some(Boolean) && (!phoneCountry || phoneCountry === "mx")
            && roster.length === minimum && !roster.some(fullName)) return;

        return kind === "initial" ? { kind, contact, phoneCountry, names: roster } : { kind, folio, names: roster };
    }

    type FacultyDraft = NonNullable<ReturnType<typeof snapshot>>;
    let registration: ReturnType<typeof RegistrationPage<FacultyDraft>>;

    function validDraft(data: FacultyDraft) {
        if (!Array.isArray(data.names) || !data.names.every(member => typeof member === "string"
            || validDraftFields(member, ["firstName", "lastName"]))) return false;
        if (data.kind === "expansion") return typeof data.folio === "string";

        return data.kind === "initial"
            && validDraftFields(data.contact, fields.map(([id]) => id))
            && (data.phoneCountry === undefined || validPhoneCountry(data.phoneCountry));
    }

    function restore(data: FacultyDraft) {
        kind = data.kind;
        // Los borradores anteriores solo guardaban el nombre completo.
        roster = data.names.map(member => typeof member === "string" ? { firstName: member, lastName: "" } : member);
        if (data.names.some(member => typeof member === "string"))
            error = "Separa el nombre y los apellidos de cada integrante antes de continuar.";
        completeRoster();
        if (data.kind === "initial") {
            contact = data.contact;
            phoneCountry = data.phoneCountry;
        } else folio = data.folio;
    }

    function resetReview() {
        error = "";
        reviewing = accepted = false;
        clearReceipt();
    }

    function resetForm() {
        kind = "initial";
        contact = emptyContact();
        phoneCountry = undefined;
        folio = "";
        roster = emptyRoster(minimum);
        resetReview();
    }

    function completeRoster() {
        if (roster.length < minimum) roster.push(...emptyRoster(minimum - roster.length));
    }

    function applyStatus(next: FacultyStatus) {
        status = next;
        if (next.open) completeRoster();
    }

    async function load() {
        loading = true;
        try {
            applyStatus(await facultyStatus());
            loadFailed = false;
        } catch { loadFailed = true; }
        finally { loading = false; }
    }
    onMount(() => { void load(); });

    function clearReceipt() {
        receiptFiles = undefined;
        receiptRevision++;
    }

    function changeKind(event: MouseEvent, next: "initial" | "expansion") {
        if (next === kind) return;
        const hasData = (kind === "initial" ? Object.values(contact).some(value => value.trim()) : folio.trim())
            || roster.some(fullName) || receipt || accepted;
        if (hasData && !window.confirm("Al cambiar de trámite se reiniciará la lista de integrantes y se quitará el comprobante. ¿Quieres continuar?")) {
            event.preventDefault();
            return;
        }
        kind = next;
        roster = emptyRoster(minimum);
        error = "";
        accepted = false;
        clearReceipt();
    }

    async function addMember() {
        roster.push(emptyMember());
        resetReview();
        await tick();
        document.getElementById("member-" + (roster.length - 1))?.focus();
    }

    async function removeMember(index: number) {
        const name = fullName(roster[index]);
        if (!window.confirm(`¿Quieres quitar a ${name || "la persona #" + (index + 1)} de la lista de integrantes?`)) return;
        roster.splice(index, 1);
        resetReview();
        await tick();
        document.getElementById("member-" + Math.min(index, roster.length - 1))?.focus();
    }

    async function showError(message: string, field = "") {
        await tick();
        const input = field && document.getElementById(field);
        if (input instanceof HTMLInputElement && !reviewing) {
            showServerError(input, message);
            focusField(input);
            return;
        }
        error = message;
        await tick();
        if (errorBox) focusField(errorBox);
    }
    async function focusHeading() {
        await tick();
        if (heading) focusField(heading);
    }

    async function edit(field: string) {
        if (sending) return;
        reviewing = false;
        accepted = false;
        error = "";
        await tick();
        const input = document.getElementById(field);
        if (input) focusField(input);
    }

    async function review(form: HTMLFormElement) {
        error = "";
        if (!validateForm(form)) return;
        reviewing = true;
        await focusHeading();
    }

    async function submit() {
        if (!status?.open || !accepted || sending || roster.length < minimum) return;
        if (!receipt || validateReceipt(receipt, status.requirements)) {
            await edit("receipt");
            return;
        }

        // Las altas y ampliaciones anteriores guardaban la referencia por separado.
        const legacyKey = "faculty-intake/" + status.edition + "/" + kind;
        try {
            if (sessionStorage.getItem(legacyKey)) {
                if (!window.confirm("Hay un envío anterior de este trámite sin confirmar. Consulta con el Comité Organizador antes de continuar. ¿Confirmas que no lo recibió y quieres enviar una nueva solicitud?")) return;
                sessionStorage.removeItem(legacyKey);
            }
        } catch { /* El navegador puede bloquear el almacenamiento de sesión. */ }

        sending = true;
        error = "";
        try {
            const body = new FormData();
            body.set("payload", JSON.stringify({
                kind, edition: status.edition, paymentRevision: status.paymentRevision, roster, consent: accepted, unitAmount: status.unitAmount,
                ...(kind === "initial" ? { contact } : { folio: folio.trim() })
            }));
            body.set("receipt", receipt);
            const result = await registration.submit(body, resetReview);
            if (!result) return;
            if (result.confirmation) {
                received = result.confirmation;
                await result.confirm();
                await focusHeading();
            } else if (result.error === "review_changed") {
                reviewing = false;
                accepted = false;
                const next = result.status;
                if (!next || !validFacultyStatus(next)) {
                    loadFailed = true;
                    clearReceipt();
                    return;
                }
                const changed = next.open && (status.unitAmount !== next.unitAmount ||
                    paymentChanged(status, next) || roster.length < (kind === "initial"
                        ? next.requirements.minRosterSize : next.requirements.minExpansionSize));
                applyStatus(next);
                if (changed || !next.open) clearReceipt();
                if (!next.open) return;
                await showError(changed
                    ? "Los datos de pago cambiaron. Verifica el importe y la cuenta de destino antes de volver a adjuntar tu comprobante."
                    : "Cambió la configuración. Revisa la tarifa, el total y el reglamento antes de continuar.");
            } else if (result.error === "closed") {
                status = { open: false, state: "closed" };
                await focusHeading();
            } else if (result.error && Object.hasOwn(messages, result.error)) {
                reviewing = false;
                accepted = false;
                const field = result.field || ({ invalid_folio: "folio", invalid_receipt: "receipt" } as Record<string,string>)[result.error];
                await showError(messages[result.error], field);
            } else await showError(messages.submission_rejected);
        } catch {
            await showError("No pudimos completar el envío. Revisa el estado de tu solicitud antes de volver a enviarla.");
        } finally {
            sending = false;
        }
    }
</script>

{#snippet section(title: string, field: string)}
    <div class="review-heading">
        <h3>{title}</h3>
        <button class="edit" type="button" disabled={sending} aria-label={"Editar " + title} onclick={() => edit(field)}>Editar</button>
    </div>
{/snippet}

{#snippet summary(data: FacultyDraft)}
    {const unitAmount = $derived(status?.open ? status.unitAmount : 0)}
    <div class="review form-card">
        {#if data.kind === "initial"}
            {@render section("Alta de delegación oficial", "firstName")}
        {:else}
            {@render section("Ampliación de delegación oficial", "folio")}
        {/if}
        {#if data.kind === "initial"}
            <details open>
                <summary>Datos del faculty</summary>
                <dl class="grid">
                    {#each fields as [id, title] (id)}
                        <div><dt>{title}</dt><dd>{id === "phone" ? formatPhone(data.contact[id]) : data.contact[id]}</dd></div>
                    {/each}
                </dl>
            </details>
        {:else}<p>Folio de faculty <strong>{data.folio}</strong></p>{/if}
        <hr />
        {@render section(`Integrantes (${data.names.length})`, "member-0")}
        <ol>{#each data.names as member, i (i)}<li>{fullName(member)}</li>{/each}</ol>
        <hr />
        {@render section("Pago", "receipt")}
        <div class="amount"><span>{data.names.length} × {money.format(unitAmount / 100)}</span><strong>{money.format(data.names.length * unitAmount / 100)} MXN</strong></div>
        {#if receipt}<p><strong>Comprobante</strong> {fileDescription(receipt)}</p>{/if}
    </div>
{/snippet}

<RegistrationPage api={facultyApi} bind:this={registration} title="Registro de faculty" form="faculty" edition={status?.open ? status.edition : undefined}
    submitting={sending} completed={!!received} unsaved={!!receipt || accepted || sending}
    {snapshot} valid={validDraft} {restore} {resetForm}>
    {#if loadFailed && !loading}
        <p class="message problem" role="alert">No pudimos consultar la convocatoria. Vuelve a intentarlo.</p>
        <button type="button" onclick={load}>Volver a intentar</button>
    {:else if !status || loading}
        <p role="status"><i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Consultando la convocatoria…</p>
    {:else if received && status.open}
        <h2 class="thanks" tabindex="-1" bind:this={heading}>
            ¡Muchas gracias{kind === "initial" ? ", " + contact.firstName.trim() : ""}!
        </h2>
        <p>Recibimos tu solicitud y estamos revisando el pago.</p>
        <RegistrationFolio edition={status.edition} {...received} faculty />
        <p>Te invitamos a estar pendiente de tu correo. Enviaremos el acuse a {#if kind === "initial"}<strong>{contact.email}</strong>{:else}la dirección registrada en el alta{/if}.</p>
        <p>Cuando se apruebe el pago, cada integrante deberá completar su registro de delegaciones.</p>
        <a class="home" href="/">Volver al inicio</a>
    {:else if !status.open}
        <h2 tabindex="-1" bind:this={heading}>{status.state === "upcoming" ? "El registro de faculty abrirá próximamente" : "Registro de faculty cerrado"}</h2>
        <a href="/registro/">Volver a las convocatorias</a>
    {:else}
        {#if reviewing}<h2 tabindex="-1" bind:this={heading}>Revisar solicitud</h2>{/if}
        {#if error}<p role="alert" class="message problem" tabindex="-1" bind:this={errorBox}>{error}</p>{/if}
        <form hidden={reviewing} novalidate {...fieldValidation} onsubmit={(event) => { event.preventDefault(); void review(event.currentTarget); }}>
            <p class="intro">Los campos con asterisco (*) son obligatorios.</p>
            <fieldset class="form-card">
                <legend>¿Qué trámite vas a realizar?</legend>
                <p>Una delegación oficial es un grupo que representa a una agrupación y tiene a una persona que lo asesora, el cual recibe el nombre de Faculty Advisor.</p>
                <div class="choices">
                    <label><input type="radio" required name="kind" checked={kind === "initial"} onclick={event => changeKind(event, "initial")} /> Registrar una delegación oficial</label>
                    <label><input type="radio" required name="kind" checked={kind === "expansion"} onclick={event => changeKind(event, "expansion")} /> Ampliar una delegación oficial</label>
                </div>
            </fieldset>
            {#if kind === "initial"}
                <fieldset class="form-card"><legend>Datos del faculty</legend>
                    <div class="grid">{#each fields as [id, title, type, autocomplete, placeholder] (id)}
                        {#if id === "institution"}<hr />{/if}
                        {#if type === "tel"}
                            <RegistrationPhone {id} label={title} bind:value={contact[id]} bind:country={phoneCountry} />
                        {:else}
                            <label class={{ wide: id === "institution" || id === "position" }}>{title}
                                <input {id} {type} {autocomplete} {placeholder} maxlength="254" required bind:value={contact[id]} />
                            </label>
                        {/if}
                    {/each}</div>
                </fieldset>
            {:else}
                <div class="form-card">
                    <label>Folio de faculty
                        <small>Copia el folio del acuse que recibiste al registrar la delegación.</small>
                        <input id="folio" bind:value={folio} required autocomplete="off" spellcheck="false" /></label>
                </div>
            {/if}
            <fieldset class="form-card"><legend>{kind === "initial" ? "Integrantes previstos" : "Integrantes adicionales"}</legend>
                {#if kind === "expansion"}<p>Incluye únicamente a las personas que deseas añadir.</p>{/if}
                <p>Mínimo {minimum} {minimum === 1 ? "persona" : "personas"}.</p>
                {#each roster as member, i (member)}
                    <div class="member" role="group" aria-label={"Integrante " + (i + 1)}>
                        <div class="grid">
                            <label>Nombre(s)<input id={"member-" + i} autocomplete={`section-member${i} given-name`} bind:value={member.firstName}
                                maxlength="254" required /></label>
                            <label>Apellido(s)<input id={"member-last-" + i} autocomplete={`section-member${i} family-name`} bind:value={member.lastName}
                                maxlength="254" required /></label>
                        </div>
                        {#if roster.length > minimum}
                            <button class="secondary" type="button" aria-label={"Quitar integrante " + (i + 1)}
                                onclick={() => removeMember(i)}>Quitar</button>
                        {/if}
                    </div>
                {/each}
                <button class="secondary" type="button" onclick={addMember}>Añadir integrante</button>
            </fieldset>
            <fieldset class="form-card"><legend>{kind === "initial" ? "Pago colectivo" : "Pago complementario"}</legend>
                <div class="amount"><span>{roster.length} × {money.format(status.unitAmount / 100)} por persona</span><strong>{total} MXN</strong></div>
                {#key receiptRevision}<RegistrationReceipt requirements={status.requirements} instructions={status.instructions} clabe={status.clabe} bind:files={receiptFiles} />{/key}
            </fieldset>
            {#key kind}<RegistrationConsent bind:accepted rulesUrl="/registro/faculty/reglamento/#desde-registro" />{/key}
            <div class="actions"><button type="submit">Revisar solicitud</button></div>
        </form>
        {#if reviewing}
            {@render summary(snapshot()!)}
            <div class="actions">
                <button disabled={sending} aria-busy={sending} onclick={submit}>
                    {#if sending}<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Enviando…{:else}Enviar solicitud{/if}
                </button>
            </div>
        {/if}
        <RegistrationPrivacy privacyUrl={status.privacyUrl} faculty />
    {/if}
</RegistrationPage>

<style>
    .choices { display: flex; flex-wrap: wrap; gap: .5rem 1.5rem; }
    .member { display: flex; align-items: end; gap: .6rem; margin-bottom: .75rem; }
    .member .grid { flex: 1; min-width: 0; }
    @media (max-width: 620px) {
        .choices label { display: flex; align-items: center; min-height: 44px; }
        .member { flex-wrap: wrap; }
        .member .grid { flex-basis: 13rem; }
    }
</style>

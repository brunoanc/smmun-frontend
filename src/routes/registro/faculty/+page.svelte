<script lang="ts">
    import { onMount, tick } from "svelte";
    import { facultyStatus, submitFaculty, type FacultyStatus } from "$lib/registration/faculty";
    import RegistrationPage from "$lib/components/RegistrationPage.svelte";

    const fields = [
        ["firstName", "Nombres", "text", "given-name"], ["lastName", "Apellidos", "text", "family-name"],
        ["email", "Correo electrónico", "email", "email"], ["phone", "Teléfono con lada", "tel", "tel"],
        ["institution", "Institución u organización", "text", "organization"], ["position", "Cargo", "text", "organization-title"]
    ] as const;
    const money = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
    const messages: Record<string, string> = {
        invalid_folio: "Revisa el folio que recibiste en el acuse de alta.",
        invalid_receipt: "Selecciona un PDF, JPG, PNG o WEBP válido de hasta 10 MB.",
        invalid_roster: "Completa el nombre de cada integrante.",
        invalid_contact: "Revisa los datos de contacto.",
        invalid_submission: "Revisa los datos y la aceptación del aviso de privacidad.",
        rate_limited: "Espera un minuto antes de volver a enviar.",
        too_large: "El envío supera el tamaño permitido. Revisa el archivo adjunto.",
        key_conflict: "Ya se recibió un envío con esta referencia. Verifica el acuse en tu correo antes de iniciar otro trámite."
    };
    let status = $state<FacultyStatus>();
    let loadFailed = $state(false);
    let kind = $state<"initial" | "expansion">("initial");
    let contact = $state<Record<string, string>>(Object.fromEntries(fields.map(([key]) => [key, ""])));
    let folio = $state("");
    let roster = $state(["", "", "", ""]);
    let receipt = $state<File>();
    let privacy = $state(false);
    let reviewing = $state(false);
    let sending = $state(false);
    let uncertain = $state(false);
    let error = $state("");
    let badField = $state("");
    let received = $state("");
    let heading = $state<HTMLElement>();
    let errorBox = $state<HTMLElement>();
    let key = "";
    const minimum = $derived(kind === "initial" ? 4 : 1);
    const total = $derived(status?.open ? money.format(status.unitAmount * roster.length / 100) : "");

    async function load() {
        loadFailed = false;
        try { status = await facultyStatus(); }
        catch { loadFailed = true; }
    }
    onMount(() => { void load(); });

    function changeKind(next: "initial" | "expansion") {
        if (next === kind) return;
        kind = next;
        roster = Array(next === "initial" ? 4 : 1).fill("");
        error = badField = "";
        privacy = false;
        receipt = undefined;
        key = "";
    }

    async function showError(message: string, field = "") {
        error = message;
        badField = field;
        await tick();
        if (field) document.getElementById(field)?.focus();
        else errorBox?.focus();
    }
    async function focusHeading() { await tick(); heading?.focus(); }

    function checkFile(file?: File) {
        if (!file || file.size === 0 || file.size > 10_000_000 ||
            !/\.(pdf|jpe?g|png|webp)$/i.test(file.name)) return messages.invalid_receipt;
        return "";
    }

    async function review() {
        error = badField = "";
        if (kind === "initial") {
            for (const [id, title] of fields) {
                if (!contact[id]?.trim()) return showError("Completa el campo " + title + ".", id);
            }
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email.trim())) return showError("Introduce un correo válido.", "email");
            if (!/^[+\d().\s-]+$/.test(contact.phone) || !/^\d{7,15}$/.test(contact.phone.replace(/\D/g, ""))) {
                return showError("Introduce un teléfono de 7 a 15 dígitos, con lada.", "phone");
            }
        } else if (!/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(folio.trim())) {
            return showError(messages.invalid_folio, "folio");
        }
        const missing = roster.findIndex(name => !name.trim());
        if (missing !== -1) return showError(messages.invalid_roster, "member-" + missing);
        const fileError = checkFile(receipt);
        if (fileError) return showError(fileError, "receipt");
        if (!privacy) return showError("Acepta el aviso de privacidad para continuar.", "privacy");
        reviewing = true;
        await focusHeading();
    }

    async function submit() {
        if (!status?.open || !receipt || sending) return;
        sending = true;
        error = badField = "";
        const storageKey = "faculty-intake/" + status.edition + "/" + kind;
        try {
            if (!key) {
                try { key = sessionStorage.getItem(storageKey) || crypto.randomUUID(); }
                catch { key = crypto.randomUUID(); }
            }
            try { sessionStorage.setItem(storageKey, key); } catch { /* El reintento en esta página conserva la clave. */ }
            const result = await submitFaculty({
                kind, edition: status.edition, roster, privacy, privacyVersion: status.privacyVersion,
                unitAmount: status.unitAmount, ...(kind === "initial" ? { contact } : { folio: folio.trim() })
            }, receipt, key);
            if (result.folio) {
                received = result.folio;
                try { sessionStorage.removeItem(storageKey); } catch { /* La solicitud ya quedó recibida. */ }
                await focusHeading();
            } else if (result.error === "review_changed" && result.status) {
                uncertain = reviewing = false;
                privacy = false;
                status = result.status;
                await showError("Cambió la configuración. Revisa la tarifa, el total y el aviso antes de continuar.");
            } else if (result.error === "closed") {
                status = { open: false };
                await focusHeading();
            } else if (result.error && messages[result.error]) {
                uncertain = result.error === "key_conflict";
                reviewing = uncertain || result.error === "rate_limited";
                const field = result.field || ({ invalid_folio: "folio", invalid_receipt: "receipt" } as Record<string,string>)[result.error];
                await showError(messages[result.error], field);
            } else throw new Error("unavailable");
        } catch {
            uncertain = true;
            await showError("No pudimos confirmar la recepción. Reintenta este mismo envío para recuperar el resultado.");
        } finally { sending = false; }
    }
</script>

<RegistrationPage title="Registro de faculty">
    {#if loadFailed}
        <h2 class="message problem">No pudimos consultar la convocatoria</h2>
        <button type="button" onclick={load}>Volver a intentar</button>
    {:else if !status}
        <p role="status">Consultando la convocatoria…</p>
    {:else if received}
        <h2 tabindex="-1" bind:this={heading}>Solicitud recibida</h2>
        <p>Conserva tu folio de faculty para consultas y ampliaciones.</p>
        <p class="folio"><strong>{received}</strong></p>
        <p>El pago está en revisión. Enviaremos el acuse al correo registrado en el alta. Tras la aprobación del pago, cada integrante deberá completar su registro de delegaciones.</p>
        <a href="/registro/">Volver a las convocatorias</a>
    {:else if !status.open}
        <h2 tabindex="-1" bind:this={heading}>Registro de faculty cerrado</h2>
        <p>La recepción de altas y ampliaciones está cerrada.</p>
        <a href="/registro/">Volver a las convocatorias</a>
    {:else}
        <h2 tabindex="-1" bind:this={heading}>{reviewing ? "Revisar solicitud" : "Delegación oficial"}</h2>
        {#if error && !badField}<p role="alert" class="message problem" tabindex="-1" bind:this={errorBox}>{error}</p>{/if}
        {#snippet fieldError(id: string)}
            {#if badField === id}<span class="field-error" id="field-error" role="alert">{error}</span>{/if}
        {/snippet}
        <form hidden={reviewing} novalidate onsubmit={(event) => { event.preventDefault(); void review(); }}>
            <fieldset class="form-card">
                <legend>¿Qué trámite vas a realizar?</legend>
                <div class="choices">
                    <label><input type="radio" name="kind" checked={kind === "initial"} onchange={() => changeKind("initial")} /> Registrar una delegación</label>
                    <label><input type="radio" name="kind" checked={kind === "expansion"} onchange={() => changeKind("expansion")} /> Ampliar una delegación</label>
                </div>
            </fieldset>
            {#if kind === "initial"}
                <fieldset class="form-card"><legend>Datos del faculty</legend>
                    <div class="grid">{#each fields as [id, title, type, autocomplete] (id)}
                        <label>{title}<input {id} {type} {autocomplete} maxlength="254" required bind:value={contact[id]}
                            aria-invalid={badField === id} aria-describedby={badField === id ? "field-error" : undefined} />
                            {@render fieldError(id)}</label>
                    {/each}</div>
                </fieldset>
            {:else}
                <div class="form-card">
                    <label>Folio de faculty<input id="folio" bind:value={folio} required autocomplete="off" spellcheck="false"
                        aria-invalid={badField === "folio"} aria-describedby={badField === "folio" ? "field-error" : undefined} />
                        {@render fieldError("folio")}</label>
                </div>
            {/if}
            <fieldset class="form-card"><legend>{kind === "initial" ? "Integrantes previstos" : "Integrantes adicionales"}</legend>
                <p>{kind === "initial" ? "Incluye al menos cuatro personas." : "Incluye únicamente a las personas que deseas añadir."}</p>
                {#each roster as _, i (i)}
                    <div class="member">
                        <label>Nombre completo · Integrante {i + 1}<input id={"member-" + i} bind:value={roster[i]}
                            maxlength="254" required aria-invalid={badField === "member-" + i}
                            aria-describedby={badField === "member-" + i ? "field-error" : undefined} />
                            {@render fieldError("member-" + i)}</label>
                        {#if roster.length > minimum}
                            <button class="secondary" type="button" aria-label={"Quitar integrante " + (i + 1)}
                                onclick={async () => { roster.splice(i, 1); await tick(); document.getElementById("member-" + Math.min(i, roster.length - 1))?.focus(); }}>Quitar</button>
                        {/if}
                    </div>
                {/each}
                <button class="secondary" type="button" onclick={async () => { roster.push(""); await tick(); document.getElementById("member-" + (roster.length - 1))?.focus(); }}>Añadir integrante</button>
            </fieldset>
            <fieldset class="form-card"><legend>{kind === "initial" ? "Pago colectivo" : "Pago complementario"}</legend>
                <div class="amount"><span>{roster.length} × {money.format(status.unitAmount / 100)} por persona</span><strong>{total} MXN</strong></div>
                <p class="instructions">{status.instructions}</p>
                {#key kind}<label>Comprobante de pago <small>PDF, JPG, PNG o WEBP de hasta 10 MB</small>
                    <input id="receipt" type="file" required accept=".pdf,.jpg,.jpeg,.png,.webp"
                        onchange={e => { receipt = e.currentTarget.files?.[0]; }}
                        aria-invalid={badField === "receipt"} aria-describedby={badField === "receipt" ? "field-error" : undefined} />
                    {@render fieldError("receipt")}</label>{/key}
            </fieldset>
            <label class="consent"><input id="privacy" type="checkbox" bind:checked={privacy} required
                aria-invalid={badField === "privacy"} aria-describedby={badField === "privacy" ? "field-error" : undefined} />
                Acepto el <a href={status.privacyUrl} target="_blank" rel="noreferrer">aviso de privacidad</a>.</label>
            {@render fieldError("privacy")}
            <div class="actions"><button type="submit">Revisar solicitud</button></div>
        </form>
        {#if reviewing}
            <div class="form-card">
                <h3>{kind === "initial" ? "Alta de delegación oficial" : "Ampliación de delegación oficial"}</h3>
                {#if kind === "initial"}<dl class="grid">{#each fields as [id, title] (id)}
                    <div><dt>{title}</dt><dd>{contact[id]}</dd></div>
                {/each}</dl>{:else}<p>Folio de faculty <strong>{folio}</strong></p>{/if}
                <h3>Integrantes ({roster.length})</h3>
                <ol>{#each roster as name, i (i)}<li>{name}</li>{/each}</ol>
                <div class="amount"><span>{roster.length} × {money.format(status.unitAmount / 100)}</span><strong>{total} MXN</strong></div>
                <p>Comprobante · {receipt?.name}</p>
            </div>
            <div class="actions">
                {#if !uncertain}<button class="secondary" disabled={sending} onclick={() => { reviewing = false; error = ""; void focusHeading(); }}>Editar solicitud</button>{/if}
                <button disabled={sending} onclick={submit}>{sending ? "Enviando…" : uncertain ? "Reintentar envío" : "Enviar solicitud"}</button>
            </div>
        {/if}
    {/if}
</RegistrationPage>

<style>
    .choices { display: flex; flex-wrap: wrap; gap: .5rem 1.5rem; }
    .member { display: flex; align-items: end; gap: .6rem; margin-bottom: .75rem; }
    .member label { flex: 1; min-width: 0; }
    .amount {
        display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: .5rem;
        padding: 1rem; border-left: .25rem solid var(--brand-yellow); background: var(--form-paper);
    }
    .amount strong { font-size: 1.25rem; }
    .instructions { margin-block: 1rem; }
</style>

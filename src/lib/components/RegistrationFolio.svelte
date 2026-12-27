<script lang="ts">
    import RegistrationCopy from "./RegistrationCopy.svelte";
    import type { Acknowledgment } from "#lib/registration/acknowledgment.ts";

    let { edition, folio, receivedOn, faculty = false, waitlisted }: Acknowledgment = $props();
    let downloading = $state(false);
    let failed = $state(false);

    async function download() {
        if (downloading) return;
        downloading = true;
        failed = false;
        try {
            const { downloadAcknowledgment } = await import("#lib/registration/acknowledgment.ts");
            await downloadAcknowledgment({ edition, folio, receivedOn, faculty, waitlisted });
        } catch {
            failed = true;
        } finally {
            downloading = false;
        }
    }
</script>

{#if waitlisted}
    <p class="message"><strong>Estás en la lista de espera.</strong> Te avisaremos por correo si se libera un lugar.</p>
{/if}
<div class="folio">
    <div class="reference">
        <strong>{faculty ? "Folio de faculty" : "Folio de la solicitud"}</strong>
        <code>{folio}</code>
        <small>{faculty ? "Guarda este folio para consultas y ampliaciones." : "Guarda este folio para cualquier consulta o aclaración."}</small>
    </div>
    <div class="folio-actions">
        <RegistrationCopy value={folio} label="folio" />
        {#if receivedOn}
            <button type="button" disabled={downloading} aria-busy={downloading} onclick={download}>
                <i class="fa-solid fa-download" aria-hidden="true"></i>
                {downloading ? "Preparando PDF…" : "Descargar acuse en PDF"}
            </button>
        {/if}
    </div>
    {#if !receivedOn}
        <p class="message" role="status">El acuse en PDF no está disponible porque falta la fecha de recepción. Guarda tu folio.</p>
    {:else if failed}
        <p class="message problem" role="alert">No pudimos generar el PDF. Guarda tu folio e intenta descargar el acuse de nuevo.</p>
    {/if}
</div>

<style>
    .folio, .folio-actions { display: flex; align-items: center; flex-wrap: wrap; gap: .75rem; }
    .reference { min-width: 0; margin-right: auto; }
    .folio-actions { gap: .5rem; }
    .folio-actions button { font-size: .9rem; }
    .folio-actions i { margin-right: .35rem; }
    .folio-actions :global(small) { order: 1; }
    .folio .message { flex-basis: 100%; margin: 0; }
    @media (max-width: 32rem) {
        .folio-actions, .folio-actions :global(button) { width: 100%; }
    }
</style>

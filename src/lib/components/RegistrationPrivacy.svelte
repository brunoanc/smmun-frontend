<script lang="ts">
    import { privacidad } from "#lib/data/privacidad.ts";
    import { registrationDocumentUrl } from "#lib/registration/validation.ts";

    let { privacyUrl, faculty = false }: { privacyUrl: string; faculty?: boolean } = $props();
    const url = $derived(registrationDocumentUrl(privacyUrl) || "/privacidad/");
</script>

<details class="privacy-summary">
    <summary>Aviso de privacidad simplificado</summary>
    {#if faculty}
        <p>{privacidad.responsable} es responsable del tratamiento de los datos de este registro. Recogemos tus datos de identificación, contacto, institución y cargo, los nombres de los integrantes de la delegación y el comprobante de pago para gestionar el registro y verificar el pago. El comprobante puede incluir datos financieros.</p>
    {:else}
        <p>{privacidad.responsable} es responsable del tratamiento de los datos de este registro. Recogemos datos de identificación, contacto, escuela, contacto de emergencia, delegación y preferencias para gestionar tu inscripción, asignar comités, verificar el pago y atender emergencias. Cuando corresponde, el comprobante incluye datos financieros.</p>
        <p>La información de salud que decidas proporcionar es sensible y opcional. Se utiliza para prever necesidades de atención y actuar ante emergencias. Puedes dejar ese campo vacío.</p>
    {/if}
    <p>Para ejercer tus derechos de acceso, rectificación, cancelación u oposición, revocar tu consentimiento o limitar el uso o divulgación de tus datos, escribe a <a href={`mailto:${privacidad.correo}`}>{privacidad.correo}</a>. Consulta los detalles en el <a href={url} target="_blank" rel="nofollow noopener noreferrer" data-sveltekit-preload-data="off" data-sveltekit-preload-code="off">aviso de privacidad integral</a> antes de completar el formulario.</p>
</details>

<style>
    .privacy-summary { line-height: 1.6; font-size: .78rem; margin: 1.25rem 0 0; overflow-wrap: anywhere; }
    .privacy-summary summary { cursor: pointer; font-weight: 700; padding: .5rem 0; }
    .privacy-summary p { margin: .6rem 0; }
    .privacy-summary a { color: #86235f; text-decoration: underline; text-underline-offset: .2em; }
</style>

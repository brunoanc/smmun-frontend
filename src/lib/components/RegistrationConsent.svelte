<script lang="ts">
    import { registrationDocumentUrl } from "#lib/registration/validation.ts";

    let { accepted = $bindable(), rulesUrl }: { accepted: boolean; rulesUrl?: string | null } = $props();
    const rules = "reglamento y protocolo del SMMUN";
    const url = $derived(registrationDocumentUrl(rulesUrl));
</script>

<label class="consent">
    <input id="consent" type="checkbox" bind:checked={accepted} required />
    Confirmo que los datos son correctos y me comprometo a respetar el
    {#if url}<a href={url} target="_blank" rel="noopener">{rules}</a>{:else}{rules}{/if}.
</label>

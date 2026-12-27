<script module lang="ts">
    const sizes = new Intl.NumberFormat("es-MX", { maximumFractionDigits: 2 });

    export function fileDescription(file: File) {
        const size = file.size < 1000 ? file.size + " B"
            : file.size < 1_000_000 ? sizes.format(file.size / 1000) + " KB"
            : sizes.format(file.size / 1_000_000) + " MB";
        return `${file.name} (${size})`;
    }
</script>

<script lang="ts">
    import RegistrationCopy from "./RegistrationCopy.svelte";
    import { showFieldError } from "#lib/registration/fieldValidation.ts";
    import { receiptHint, validateReceipt, validReceiptType, type ReceiptRequirements } from "#lib/registration/validation.ts";

    let { files = $bindable(), requirements, instructions, clabe }: {
        requirements: ReceiptRequirements;
        files: FileList | undefined;
        instructions: string;
        clabe?: string | null;
    } = $props();
    const account = $derived(typeof clabe === "string" && /^\d{18}$/.test(clabe) ? clabe : "");
    let preview = $state("");
    let input: HTMLInputElement;

    const file = $derived(files?.[0]);
    let dragging = $state(false);

    $effect(() => {
        const message = file ? validateReceipt(file, requirements) : "";
        input.setCustomValidity(message);
        if (file) showFieldError(input, message || undefined);
    });

    $effect(() => {
        if (!file) return;
        const type = validReceiptType(file, requirements);
        if (!type || (type === "application/pdf" && !navigator.pdfViewerEnabled)) return;
        const url = URL.createObjectURL(file.type === type ? file : file.slice(0, file.size, type));
        preview = url;
        return () => {
            URL.revokeObjectURL(url);
            preview = "";
        };
    });

    function remove() {
        input.files = new DataTransfer().files;
        input.dispatchEvent(new Event("change", { bubbles: true }));
        input.focus();
    }
</script>

{#if account}
    <div class="clabe">
        <div><h3>CLABE interbancaria</h3><code>{account}</code></div>
        {#key account}<RegistrationCopy value={account} label="CLABE" />{/key}
    </div>
{/if}

{#if instructions}
    <div class="payment-notes">
        <h3>Instrucciones de pago</h3>
        <p class="instructions">{instructions}</p>
    </div>
{/if}
{#if instructions || account}<hr />{/if}

<label>
    Comprobante de pago
    <small><i class="fa-solid fa-circle-info" aria-hidden="true"></i> {receiptHint(requirements)}</small>
    <span class={["drop", { dragging }]}>
        <i class="fa-solid fa-cloud-arrow-up" aria-hidden="true"></i>
        <span aria-live="polite">{file ? fileDescription(file) : "Arrastra tu comprobante aquí o selecciona un archivo."}</span>
        {#if file}<span class="replace">Cambiar archivo</span>{/if}
        <input bind:this={input} id="receipt" type="file" aria-label="Comprobante de pago" required
            accept={requirements.receiptExtensions.map(ext => "." + ext).join(",")} bind:files
            ondragenter={() => dragging = true} ondragleave={() => dragging = false} ondrop={() => dragging = false} />
    </span>
</label>
{#if file}
    <div class="receipt-actions">
        {#if preview}<a href={preview} target="_blank" rel="noopener noreferrer">Vista previa <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i></a>{/if}
        <button type="button" class="edit" onclick={remove}>Eliminar comprobante</button>
    </div>
{/if}

<style>
    .fa-circle-info { color: var(--brand-blue); margin-right: .2rem; }
    .clabe { margin-bottom: 1.25rem; font-weight: 700; }
    .clabe h3, .payment-notes h3 { margin: 0 0 .4rem; font-size: 1rem; }
    .payment-notes p { margin: 0; }

    .clabe code { user-select: all; font-size: 1.1rem; letter-spacing: .04em; }
    .clabe, .receipt-actions { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: .25rem .75rem; }
    .receipt-actions a { display: inline-flex; align-items: center; gap: .45rem; min-height: 44px; font-size: .9rem; }
    .receipt-actions button.edit { color: #a51c32; }
    .drop {
        position: relative;
        display: grid;
        justify-items: center;
        gap: .5rem;
        padding: 1.25rem;
        border: 2px dashed var(--color-input-border);
        border-radius: var(--radius-md);
        background: var(--form-paper);
        text-align: center;
        color: var(--brand-indigo);
    }
    .drop i { font-size: 1.5rem; }
    .replace { text-decoration: underline; font-size: .9rem; }
    .drop input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
    .drop:hover, .dragging { border-color: var(--brand-blue); background: #eef7fc; }
    .drop:has(:focus-visible) { outline: 3px solid var(--brand-blue); outline-offset: 3px; }
    .drop:has(:global([aria-invalid="true"])) { border-color: #b42336; }
</style>

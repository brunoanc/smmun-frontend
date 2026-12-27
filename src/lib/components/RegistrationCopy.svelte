<script lang="ts">
    import { onDestroy } from "svelte";

    let { value, label }: { value: string; label: "folio" | "CLABE" } = $props();
    let feedback = $state("");

    let copied = $state(false);
    let reset: ReturnType<typeof setTimeout>;
    onDestroy(() => clearTimeout(reset));

    async function copy() {
        clearTimeout(reset);
        copied = false;
        try {
            await navigator.clipboard.writeText(value);
            copied = true;
            reset = setTimeout(() => {
                copied = false;
                feedback = "";
            }, 2000);
            feedback = label === "folio" ? "Folio copiado." : "CLABE copiada.";
        } catch {
            feedback = label === "folio" ? "No se pudo copiar el folio. Selecciónalo y cópialo manualmente."
                : "No se pudo copiar la CLABE. Selecciónala y cópiala manualmente.";
        }
    }
</script>

<button type="button" class="secondary" onclick={copy}>
    <i class={copied ? "fa-solid fa-check" : "fa-regular fa-copy"} aria-hidden="true"></i> Copiar {label}
</button>
<small role="status">{feedback}</small>

<style>
    button.secondary { font-size: .9rem; }
    i { margin-right: .35rem; }
    .fa-check { color: #238151; }
    @media (prefers-reduced-motion: no-preference) {
        .fa-check { animation: copied .2s ease-out; }
    }
    @keyframes copied {
        from { opacity: .4; transform: scale(.7); }
    }
    small { flex-basis: 100%; }
    small:empty { display: none; }
</style>

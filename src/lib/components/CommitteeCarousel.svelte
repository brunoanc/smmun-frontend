<script lang="ts">
    import { assets } from "$app/manifest";
    import { asset } from "$app/paths";
    import { committeeSlideText } from "#lib/data/committeeSlides.ts";

    let { committee, abbreviation }: { committee: string; abbreviation: string } = $props();
    const root = "assets/img/comites/";
    const folder = $derived(root + committee.trim().toLowerCase().replace(/\s+/g, "_") + "/");
    const slides = $derived(assets
        .filter(({ path }) => path.startsWith(folder) && /^\d+\.webp$/.test(path.slice(folder.length)))
        .sort((a, b) => a.path.localeCompare(b.path, "es", { numeric: true })));

    let dialog = $state<HTMLDialogElement>();
    let closeButton = $state<HTMLButtonElement>();
    let retryButton = $state<HTMLButtonElement>();
    let index = $state(0);
    const slide = $derived(slides[index]?.path);
    let image = $state<HTMLImageElement>();
    let open = $state(false);
    let imageState = $state<"loading" | "ready" | "failed">("loading");
    let start: Touch | undefined;

    function updateImage(event: Event) {
        if (event.currentTarget === image) imageState = event.type === "load" ? "ready" : "failed";
    }

    function loadImage() {
        if (document.activeElement === retryButton) closeButton?.focus();
        imageState = "loading";
    }

    function move(delta: number) {
        if (slides.length < 2) return;
        index = (index + delta + slides.length) % slides.length;
        loadImage();
    }

    function swipe(event: TouchEvent) {
        if (!start) return;
        const end = event.changedTouches[0];
        const dx = end.clientX - start.clientX;
        if (Math.abs(dx) > Math.max(40, Math.abs(end.clientY - start.clientY))) move(dx < 0 ? 1 : -1);
        start = undefined;
    }
</script>

{#if slide}
    {const file = $derived(slide.slice(root.length))}
    {const previewPath = $derived(folder + "preview/" + slide.slice(folder.length))}
    {const preview = $derived(assets.find(({ path }) => path === previewPath)?.path ?? slide)}
    {const description = $derived(committeeSlideText[file] ?? "Tópicos de " + abbreviation + ", imagen " + (index + 1))}
    {const language = $derived(file.startsWith("icrc/") ? "en" : "es")}
    <button type="button" class="secondary topics" aria-haspopup="dialog" aria-label={"Ver tópicos de " + abbreviation}
        onclick={() => { open = true; dialog?.showModal(); }}>
        <i class="fa-regular fa-images" aria-hidden="true"></i> Ver tópicos
    </button>
    <dialog bind:this={dialog} closedby="any" aria-label={"Tópicos de " + abbreviation}
        onclose={() => { open = false; index = 0; imageState = "loading"; }}
        ontouchstart={event => start = event.touches.length === 1 ? event.touches[0] : undefined}
        ontouchend={swipe}
        onkeydown={event => {
            if (event.key === "ArrowLeft") move(-1);
            if (event.key === "ArrowRight") move(1);
        }}>
        <div class="toolbar">
            <strong>{abbreviation}</strong>
            <a href={asset(slide)} target="_blank" rel="noopener" aria-label="Abrir imagen en otra pestaña" title="Abrir imagen en otra pestaña">
                <i class="fa-solid fa-expand" aria-hidden="true"></i>
            </a>
            <button bind:this={closeButton} type="button" aria-label="Cerrar" onclick={() => dialog?.close()}>
                <i class="fa-solid fa-xmark" aria-hidden="true"></i>
            </button>
        </div>
        {#if open}
            <div class="slide">
                {#if imageState === "failed"}
                    <div class="fallback">
                        <p lang={language}>{description}</p>
                        <button bind:this={retryButton} type="button" onclick={loadImage}>Reintentar carga de imagen</button>
                    </div>
                {:else}
                    {#if imageState === "loading"}<span role="status">Cargando imagen…</span>{/if}
                    {#key preview}
                        <img bind:this={image} src={asset(preview)} lang={language} alt={description}
                            width="1080" height="1350" onload={updateImage} onerror={updateImage} />
                    {/key}
                {/if}
            </div>
        {/if}
        {#if slides.length > 1}
            <div class="toolbar">
                <button type="button" aria-label="Imagen anterior" onclick={() => move(-1)}>
                    <i class="fa-solid fa-chevron-left" aria-hidden="true"></i>
                </button>
                <span aria-live="polite" aria-atomic="true">
                    {index + 1} de {slides.length}
                    <span class="announcement" lang={language}>{description}</span>
                </span>
                <button type="button" aria-label="Imagen siguiente" onclick={() => move(1)}>
                    <i class="fa-solid fa-chevron-right" aria-hidden="true"></i>
                </button>
            </div>
        {/if}
    </dialog>
{/if}

<style>
    .topics i { margin-right: .25rem; }
    .announcement { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    dialog {
        margin: auto;
        border: 0;
        padding: 0;
        width: min(100%, max(18rem, 80dvh - 6rem), 54rem);
        max-width: 100%;
        max-height: 100dvh;
        border-radius: var(--radius-lg);
        color: var(--brand-indigo);
    }
    dialog::backdrop { background: rgb(12 7 46 / 80%); }
    :global(html):has(dialog[open]) { overflow: hidden; }
    .slide {
        display: grid;
        place-items: center;
        width: 100%;
        aspect-ratio: 4 / 5;
        max-height: calc(100dvh - 7rem);
        background: var(--brand-indigo);
        color: white;
    }
    .slide > * { grid-area: 1 / 1; }
    .fallback {
        display: grid;
        justify-items: center;
        gap: 1rem;
        max-height: 100%;
        overflow: auto;
        padding: 1.25rem;
    }
    .fallback p { margin: 0; }
    img { width: 100%; height: 100%; min-height: 0; object-fit: contain; }
    .toolbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: .25rem .5rem;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
    }
    .toolbar strong { margin: 0 auto 0 .5rem; }
    .toolbar :is(a, button) {
        display: grid;
        place-items: center;
        width: 44px;
        height: 44px;
        padding: 0;
        font-size: 1.2rem;
        color: inherit;
        background: transparent;
        text-decoration: none;
        border-radius: var(--radius-md);
    }
    .toolbar :is(a, button):hover { background: var(--form-paper); }
</style>

<script lang="ts">
    import { tick } from "svelte";
    import { showFieldError } from "#lib/registration/fieldValidation.ts";
    import { searchKey, splitMatch, type PreferenceOption } from "#lib/registration/preferenceOptions.ts";

    let { id, label, placeholder, options, value, disabledValues, onchange }: {
        id: string;
        label: string;
        placeholder: string;
        options: PreferenceOption[];
        value: string;
        disabledValues: string[];
        onchange: (value: string) => void;
    } = $props();

    const helpId = $props.id();
    let field: HTMLDivElement;
    let input: HTMLInputElement;
    let open = $state(false);
    let overlay = $state<{ top: number; height: number }>();
    let above = $state(false);
    let space = $state(0);
    let announcement = $state("");
    let query = $state("");
    let active = $state(-1);
    const selected = $derived(options.find(option => option.value === value));
    const display = $derived(selected?.abbreviation
        ? selected.abbreviation + " - " + selected.label : selected?.label ?? "");
    const key = $derived(searchKey(query));
    const matches = $derived.by(() => {
        if (!key) return options;
        const exact: PreferenceOption[] = [];
        const partial: PreferenceOption[] = [];
        for (const option of options) {
            const short = searchKey(option.abbreviation ?? "");
            const alias = searchKey(option.alias ?? "");
            if (short === key || alias === key) exact.push(option);
            else if (short.includes(key) || alias.includes(key) || searchKey(option.label).includes(key) ||
                (option.group && searchKey(option.group).includes(key))) partial.push(option);
        }
        return [...exact, ...partial];
    });

    function enabled(option: PreferenceOption) {
        return !disabledValues.includes(option.value);
    }

    function visibleBounds() {
        const viewport = window.visualViewport;
        const offset = viewport?.offsetTop ?? 0;
        const top = Math.max(offset, document.querySelector("nav")?.getBoundingClientRect().bottom ?? 0);
        return { offset, top, bottom: offset + (viewport?.height ?? window.innerHeight) };
    }

    $effect(() => {
        if (!open) return;
        const main = input.closest("main");
        const controller = new AbortController();
        const { signal } = controller;

        function position(event?: Event) {
            const { offset, top, bottom } = visibleBounds();
            const height = input.offsetHeight;
            // Reserva espacio para una opción completa cuando el teclado cubre la página.
            if (bottom - top < height + 104) {
                overlay = { top: offset, height: bottom - offset };
                return;
            }
            overlay = undefined;
            if (event?.type !== "scroll") {
                const start = field.getBoundingClientRect().top;
                const end = start + height;
                const cramped = Math.max(start - top, bottom - end) < 144;
                if (end > bottom || start < top || cramped) {
                    const delta = end > bottom ? end - bottom + 4 : start - top - 4;
                    window.scrollBy({ top: delta, behavior: "instant" });
                }
            }
            const rect = field.getBoundingClientRect();
            const bounds = main?.getBoundingClientRect();
            const before = rect.top - Math.max(top, bounds?.top ?? top);
            const after = Math.min(bottom, bounds?.bottom ?? bottom) - rect.top - height;
            const openAbove = before > after && after < 304;
            above = openAbove;
            space = Math.max(0, (openAbove ? before : after) - 10);
        }

        position();
        for (const target of [window, window.visualViewport]) {
            target?.addEventListener("resize", position, { signal });
            target?.addEventListener("scroll", position, { signal, passive: true });
        }
        return () => controller.abort();
    });

    $effect(() => {
        if (!open) return;
        const count = matches.length;
        const available = matches.filter(enabled).length;
        const results = count === 1 ? "1 resultado" : count + " resultados";
        const term = query.trim() ? " para «" + query.trim() + "»" : "";
        const message = (count ? results : "Sin resultados") + term + "." +
            (count > available ? " " + available + (available === 1 ? " disponible." : " disponibles.") : "");
        const timer = window.setTimeout(() => announcement = message, 200);
        return () => window.clearTimeout(timer);
    });

    const optionId = (option: PreferenceOption) => id + "-option-" + encodeURIComponent(option.value);
    const activeId = $derived(open && matches[active] ? optionId(matches[active]) : undefined);
    $effect(() => {
        if (!open) return;
        const term = query;
        const option = matches[active];
        if (!option) return;
        void tick().then(() => {
            if (!open || term !== query || option !== matches[active]) return;
            const item = document.getElementById(optionId(option));
            const list = item?.parentElement;
            if (item && list) list.scrollTop = item.offsetTop - Math.max(0, (list.clientHeight - item.offsetHeight) / 2);
        });
    });

    function keepActiveVisible(list: HTMLDivElement) {
        const observer = new ResizeObserver(() => {
            const item = list.querySelector<HTMLElement>(".active");
            if (!item) return;
            const top = item.offsetTop;
            const bottom = top + item.offsetHeight;
            if (top < list.scrollTop) list.scrollTop = top;
            else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = Math.min(top, bottom - list.clientHeight);
        });
        observer.observe(list);
        return () => observer.disconnect();
    }

    async function close() {
        open = false;
        announcement = "";
        if (!overlay) return;
        overlay = undefined;
        await tick();
        if (open || document.activeElement !== input) return;
        const { top, bottom } = visibleBounds();
        const rect = field.getBoundingClientRect();
        if (rect.top < top || rect.bottom > bottom) {
            window.scrollBy({ top: rect.top - top - 4, behavior: "instant" });
        }
    }

    function toggle() {
        input.focus({ preventScroll: true });
        if (open) close();
        else expand();
    }

    function expand(text = "") {
        if (!open) announcement = "";
        query = text;
        open = true;
        const current = matches.findIndex(option => option.value === value);
        active = !text && current >= 0 ? current : matches.findIndex(enabled);
    }

    async function choose(option: PreferenceOption) {
        if (!enabled(option)) return;
        close();
        if (value !== option.value) onchange(option.value);
        await tick();
        announcement = "Seleccionaste " + display + ".";
        showFieldError(input);
        input.setSelectionRange(0, 0);
    }

    function keydown(event: KeyboardEvent) {
        if (event.isComposing) return;
        if (event.key === "Escape" && open) {
            event.preventDefault();
            close();
        } else if (event.key === "Enter") {
            event.preventDefault();
            if (!open) expand();
            else if (matches[active]) void choose(matches[active]);
        } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            if (!open) return expand();
            const direction = event.key === "ArrowDown" ? 1 : -1;
            for (let i = active + direction; matches[i]; i += direction) {
                if (enabled(matches[i])) {
                    active = i;
                    break;
                }
            }
        }
    }
</script>

{#snippet highlighted(text: string)}
    {const parts = $derived(splitMatch(text, key))}
    {#if parts}{parts[0]}<mark>{parts[1]}</mark>{parts[2]}{:else}{text}{/if}
{/snippet}

<div class="search-select">
    <label for={id}>{label}</label>
    <span hidden id={helpId}>Escribe para buscar. Usa las flechas para recorrer las opciones, Enter para elegir y Escape para cerrar.</span>
    <span class="announcement" role="status" aria-live="polite" aria-atomic="true">{announcement}</span>
    <div class="field" bind:this={field}>
        {#if selected}
            <span class="selection" aria-hidden="true"><span class="emoji">{selected.emoji}</span>{display}</span>
        {/if}
        <div class={["control", { overlay }]} style:top={overlay && overlay.top + "px"} style:height={overlay && overlay.height + "px"}>
            <input bind:this={input} {id} type="text" required autocomplete="off" spellcheck="false"
                role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls={open ? id + "-list" : undefined}
                aria-activedescendant={activeId} aria-describedby={helpId}
                data-selection={value} value={open ? query : display}
                placeholder={open ? placeholder : "Selecciona una opción"}
                onclick={() => { if (!open) expand(); }}
                onbeforeinput={() => { if (!open) input.select(); }}
                oninput={event => expand(event.currentTarget.value)}
                onblur={close} onkeydown={keydown} />
            {#if open}
                <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
                {#if query}
                    <button class="action clear" type="button" aria-label="Limpiar búsqueda" tabindex="-1"
                        onmousedown={event => event.preventDefault()} onclick={() => expand()}>
                        <i class="fa-solid fa-xmark" aria-hidden="true"></i>
                    </button>
                {/if}
            {/if}
            <button class="action" type="button" tabindex="-1" aria-label={open ? "Cerrar opciones" : "Abrir opciones"}
                onmousedown={event => event.preventDefault()} onclick={toggle}>
                <i class={["fa-solid", open ? "fa-chevron-up" : "fa-chevron-down"]} aria-hidden="true"></i>
            </button>
            {#if open}
                <div class={["results", { above, compact: overlay || space < 136 }]} style:--space={space + "px"} role="listbox" tabindex="-1" id={id + "-list"} aria-label={label}
                    {@attach keepActiveVisible} onmousedown={event => event.preventDefault()}>
                    {#each matches as option, i (option.value)}
                        {#if option.group && option.group !== matches[i-1]?.group}
                            <div class="group" role="presentation">{@render highlighted(option.group)}</div>
                        {/if}
                        <button type="button" tabindex="-1" role="option" id={optionId(option)}
                            aria-posinset={i + 1} aria-setsize={matches.length}
                            aria-selected={option.value === value} aria-disabled={!enabled(option)}
                            class={["option", { active: i === active }]} onclick={() => choose(option)}>
                            <span class="emoji" aria-hidden="true">{option.emoji}</span>
                            <span class="name">
                                {@render highlighted(option.label)}
                                {#if !option.abbreviation && option.alias && key && searchKey(option.alias).includes(key) && !searchKey(option.label).includes(key)}
                                    <span class="alias">{@render highlighted(option.alias)}</span>
                                {/if}
                                {#if !enabled(option)}<span class="used">Ya seleccionado</span>{/if}
                            </span>
                            {#if option.abbreviation}
                                <span class="short">{@render highlighted(option.abbreviation)}</span>
                            {/if}
                            {#if option.value === value}<i class="fa-solid fa-check" aria-hidden="true"></i>{/if}
                        </button>
                    {:else}
                        <p aria-hidden="true">No encontramos resultados para «{query.trim()}».</p>
                    {/each}
                </div>
            {/if}
        </div>
    </div>
</div>

<style>
    .search-select { position: relative; }
    .announcement { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    .field { display: grid; min-height: 2.85rem; margin-top: .35rem; }
    .control { grid-area: 1 / 1; min-width: 0; display: grid; position: relative; align-items: center; }
    .control:has([aria-expanded="true"]) { align-self: start; }
    .field:has([aria-expanded="true"]) .selection { visibility: hidden; }
    .search-select .control input {
        grid-area: 1 / 1; height: 100%; margin: 0; padding-inline-end: 2.8rem; cursor: pointer;
    }
    .control input[aria-expanded="true"] {
        cursor: text; border-color: var(--brand-blue); background: white; padding-inline-start: 2.6rem;
    }
    .control:has(.clear) input { padding-inline-end: 5.5rem; }
    .selection {
        grid-area: 1 / 1; z-index: 1; display: flex; gap: .7rem; align-items: center;
        background: var(--form-paper); border-radius: var(--radius-md) 0 0 var(--radius-md);
        margin: 1px 2.8rem 1px 1px; padding: .6rem 0 .6rem .75rem;
        line-height: 1.4; pointer-events: none; font-weight: 500;
    }
    .control > i { position: absolute; left: .85rem; pointer-events: none; color: var(--brand-indigo); }
    .control button.action {
        position: absolute; right: 0; width: 2.75rem; padding: 0; font-size: .9rem;
        color: var(--brand-indigo); background: transparent;
    }
    .control button.clear { right: 2.75rem; font-size: 1.1rem; }
    .control button.action:hover { background: #ebe8f6; }
    .emoji { font-size: 1.2rem; }
    mark { background: #ffea9d; color: var(--brand-indigo); border-radius: .15rem; font-weight: 750; }
    .alias, .used { display: block; font-size: .82rem; font-weight: 650; color: var(--form-muted); }
    .results {
        position: absolute; inset-inline: 0; top: calc(100% + .35rem); z-index: 10;
        padding: .35rem; max-height: min(19rem, var(--space)); overflow-y: auto; overscroll-behavior: contain;
        transition-property: none;
        background: white; border: 1px solid var(--form-line); border-radius: var(--radius-md);
        box-shadow: 0 .6rem 1.65rem rgb(25 15 91 / 15%);
    }
    .results.above { bottom: calc(100% + .35rem); top: auto; }
    .control.overlay {
        position: fixed; inset-inline: 0; z-index: 52; padding: .375rem; gap: .375rem;
        grid-template-rows: 2.85rem minmax(0, 1fr); background: white;
    }
    .control.overlay > :is(i, button.action) { position: relative; grid-area: 1 / 1; }
    .overlay > i { justify-self: start; }
    .overlay > button.action { justify-self: end; }
    .control.overlay .results { position: relative; inset: auto; max-height: none; align-self: stretch; }
    .results button.option {
        display: flex; width: 100%; gap: .75rem; align-items: center; padding: .65rem .75rem;
        background: white; color: inherit; text-align: left; font-weight: 500; line-height: 1.4;
    }
    .results button.option[aria-disabled="true"] { color: var(--form-muted); border-color: transparent; opacity: 1; cursor: not-allowed; }
    .results button.option.active, .results button.option[aria-disabled="false"]:hover { background: var(--form-paper); color: var(--brand-indigo); }
    .results button.option.active { outline: 2px solid var(--brand-blue); outline-offset: -2px; }
    @media (prefers-reduced-motion: reduce) {
        .results * { transition-property: none; }
    }
    @media (forced-colors: active) {
        .results button.option.active { outline-color: Highlight; }
    }
    .results button.option[aria-selected="true"] { font-weight: 700; }
    .short, .group { font-size: .8rem; color: var(--brand-indigo); font-weight: 750; }
    .short { white-space: nowrap; margin-left: auto; background: #ebe8f6; border-radius: .3rem; padding: .2rem .4rem; }
    .group, .results p { margin: 0; padding: .5rem .75rem; }
    .results p { color: var(--form-muted); }
    .results.compact button.option { display: block; padding: .3rem .45rem; font-size: .85rem; line-height: 1.25; }
    .compact .emoji { margin-right: .4rem; font-size: 1rem; }
    .compact .short { margin-left: .4rem; }
    @media (max-width: 560px) {
        .results:not(.compact) button.option:has(.short) {
            display: grid; grid-template-columns: auto 1fr auto; gap: .35rem .6rem;
        }
        .results:not(.compact) .option .short { grid-area: 1 / 2; justify-self: start; margin: 0; }
        .results:not(.compact) .option:has(.short) .name { grid-area: 2 / 1 / auto / -1; font-size: .9rem; }
    }
</style>

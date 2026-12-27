<script lang="ts">
    import { onMount } from "svelte";
    import type { FullAutoFill } from "svelte/elements";
    import type { Iso2 } from "intl-tel-input";
    import { intlPhone } from "#lib/actions/intlPhone.ts";
    import "intl-tel-input/styles";

    let { id, label, autocomplete = "tel", value = $bindable(), country = $bindable() }: {
        id: string; label: string; autocomplete?: FullAutoFill; value: string; country?: Iso2
    } = $props();
    let input: HTMLInputElement;

    onMount(() => {
        input.value = value;
        return intlPhone(input, country, (number, selected) => {
            value = number;
            if (selected) country = selected;
        }).destroy;
    });
</script>

<div class="phone-field">
    <label for={id}>{label}</label>
    <input {id} type="tel" bind:this={input} required {autocomplete} maxlength="30" />
</div>

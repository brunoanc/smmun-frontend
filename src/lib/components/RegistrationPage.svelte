<script lang="ts">
    import type { Snippet } from "svelte";
    import TituloRegistro from "$lib/components/TituloRegistro.svelte";
    import "$lib/styles/our-spark-tokens.css";
    import "$lib/styles/our-spark-typography.css";
    import "$lib/styles/registration-page.css";

    let { title, children }: { title: string; children: Snippet } = $props();
</script>

<div class="our-spark registration-page">
    <TituloRegistro compact text={title} tagline="" />
    <div class="registration-content">
        {@render children()}
    </div>
</div>

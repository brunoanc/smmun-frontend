<script lang="ts">
    import { onMount } from "svelte";

    type Post = { permalink: string; image: string; caption: string };
    let posts = $state<Post[]>([]);

    // El código de un widget externo podría leer los borradores de inscripción de este origen.
    onMount(() => {
        const controller = new AbortController();
        fetch("https://feeds.behold.so/Lf9sgrB1b0m8PfiPiGH1", {
            signal: controller.signal, credentials: "omit", referrerPolicy: "no-referrer"
        }).then(async response => {
            if (!response.ok) return;
            const feed = await response.json();
            if (!Array.isArray(feed?.posts)) return;
            const gallery: Post[] = [];
            for (const post of feed.posts) {
                const image = post?.sizes?.medium?.mediaUrl;
                const permalink = post?.permalink;
                if (typeof image !== "string" || !image.startsWith("https://behold.pictures/") ||
                    typeof permalink !== "string" || !permalink.startsWith("https://www.instagram.com/")) continue;
                const caption = typeof post.prunedCaption === "string" ? post.prunedCaption.trim() : "";
                gallery.push({ permalink, image, caption });
                if (gallery.length === 4) break;
            }
            posts = gallery;
        }).catch(() => { /* El enlace al perfil sigue disponible sin la galería. */ });
        return () => controller.abort();
    });
</script>

{#if posts.length}
    <div class="gallery">
        {#each posts as post, index}
            <a href={post.permalink} target="_blank" rel="noopener noreferrer">
                <img src={post.image} alt={post.caption || `Publicación ${index + 1} de @smmunoficial`}
                    loading="lazy" referrerpolicy="no-referrer" width="560" height="700" />
                <i class="fa-brands fa-instagram" aria-hidden="true"></i>
            </a>
        {/each}
    </div>
{:else}
    <a href="https://www.instagram.com/smmunoficial/" target="_blank" rel="noopener noreferrer">Ver publicaciones en Instagram</a>
{/if}

<style>
    .gallery {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 20px;
        max-width: 1480px;
        margin: 0 auto;
    }
    .gallery a { position: relative; overflow: hidden; background: var(--navy); }
    img { display: block; width: 100%; height: auto; aspect-ratio: 4 / 5; object-fit: cover; }
    i { position: absolute; inset: 0; width: auto; display: grid; place-items: center; color: white; font-size: 2rem; opacity: 0; }
    a:is(:hover, :focus-visible) img { opacity: .4; transform: scale(1.04); }
    a:is(:hover, :focus-visible) i { opacity: 1; }
    @media (prefers-reduced-motion: no-preference) {
        img { transition: transform .25s, opacity .25s; }
    }
    @media (max-width: 820px) { .gallery { grid-template-columns: repeat(2, 1fr); } }
    @media (max-width: 520px) { .gallery { grid-template-columns: 1fr; } }
</style>

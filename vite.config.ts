import adapter from "@sveltejs/adapter-static";
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";
import { sveltekit, type Config } from "@sveltejs/kit/vite";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import subsetFont from "subset-font";
import { svelteSitemap } from 'svelte-sitemap/vite';
import { defineConfig, loadEnv, type Plugin } from "vite";

type CspDirectives = Required<Required<Config>["csp"]>["directives"];

function registrationOrigins(mode: string) {
    const env = loadEnv(mode, process.cwd(), "VITE_");
    return new Set([env.VITE_DELEGATION_API_URL, env.VITE_FACULTY_API_URL]
        .flatMap(url => url ? [new URL(url).origin] : []) as CspDirectives["connect-src"]);
}

function acknowledgmentFonts(): Plugin {
    const id = "virtual:acknowledgment-fonts";
    return {
        name: "acknowledgment-fonts",
        resolveId(source) {
            if (source === id) return "\0" + id;
        },
        async load(source) {
            if (source !== "\0" + id) return;

            // El PDF necesita fuentes TTF con pesos fijos y cifras alineadas.
            const latin = Array.from({ length: 0x180 - 0x20 }, (_, i) => String.fromCharCode(i + 0x20)).join("") + "–—…•‘’“”";
            const font = async (file: string, weight?: number) => {
                const path = resolve("static/assets/fonts", file);
                this.addWatchFile(path);
                const original = await readFile(path);
                const options = {
                    targetFormat: "truetype" as const,
                    variationAxes: weight ? { wght: weight } : undefined,
                    preserveNameIds: [13, 14],
                    keepFeatures: ["lnum"],
                    noHinting: true
                };
                return (await subsetFont(original, latin, options)).toString("base64");
            };

            const fonts = {
                regular: await font("raleway-variable.ttf", 500),
                bold: await font("raleway-variable.ttf", 700),
                title: await font("binate-bold.woff2"),
                signature: await font("caveat-variable.ttf", 400)
            };
            return `export default ${JSON.stringify(fonts)};`;
        }
    };
}

export default defineConfig(({ mode }) => ({
    plugins: [
        acknowledgmentFonts(),
        sveltekit({
            preprocess: vitePreprocess(),
            adapter: adapter(),
            csp: {
                directives: {
                    "default-src": ["self"],
                    "base-uri": ["self"],
                    "object-src": ["none"],
                    "script-src": ["self"],
                    "style-src": ["self", "unsafe-inline"],
                    "img-src": ["self", "data:", "https:"],
                    "font-src": ["self", "data:"],
                    "connect-src": ["self", "https://feeds.behold.so", ...registrationOrigins(mode)],
                    "frame-src": ["https://script.google.com", "https://*.googleusercontent.com"]
                }
            }
        }),
        svelteSitemap({ domain: 'https://smmun.com', resetTime: true, ignore: ['registro/valladolidmun', 'privacidad'], changeFreq: 'monthly' })
    ]
}));

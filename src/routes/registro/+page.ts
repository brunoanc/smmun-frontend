import type { PageLoad } from "./$types";
import { siteConfig } from "#lib/data/site.ts";

export const load: PageLoad = () => {
    return {
        title: `Registro | ${siteConfig.edicion}`,
        description: `Consulta las convocatorias de delegaciones, faculty y staff de ${siteConfig.edicion}.`
    };
};

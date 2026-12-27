import type { PageLoad } from "./$types";
import { nombreEdicion, siteConfig } from "#lib/data/site.ts";

export const load: PageLoad = () => {
    return {
        title: `Registro de delegaciones | ${siteConfig.edicion}`,
        description: `Formulario de registro de delegaciones para ${nombreEdicion}.`
    };
};

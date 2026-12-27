import type { PageLoad } from "./$types";
import { siteConfig } from "#lib/data/site.ts";

export const load: PageLoad = () => {
    return {
        title: `Recursos | ${siteConfig.edicion}`,
        description: `Los comités, manuales y recursos para participantes del ${siteConfig.edicion} estarán disponibles próximamente.`
    };
};

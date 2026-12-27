import type { PageLoad } from "./$types";
import { siteConfig } from "#lib/data/site.ts";

export const load: PageLoad = () => ({
    title: `Registro de faculty | ${siteConfig.edicion}`,
    description: `Registra o amplía la delegación oficial de tu institución para ${siteConfig.edicion}.`
});

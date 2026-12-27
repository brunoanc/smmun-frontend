import type { PageLoad } from "./$types";
import { siteConfig } from "#lib/data/site.ts";

export const load: PageLoad = () => ({
    title: `Reglamento de faculty | ${siteConfig.edicion}`,
    description: `Tarifas, política de equidad, uso de imagen y condiciones académicas para Faculty Advisors de ${siteConfig.edicion}.`
});

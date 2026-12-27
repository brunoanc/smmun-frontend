import type { PageLoad } from "./$types";
import { siteConfig } from "#lib/data/site.ts";

export const load: PageLoad = () => {
    return {
        title: `¿Quiénes somos? | ${siteConfig.edicion}`,
        description: "Conoce la misión, visión e historia del Modelo de Naciones Unidas del Sureste Mexicano."
    };
};

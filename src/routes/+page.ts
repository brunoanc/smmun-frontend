import type { PageLoad } from "./$types";
import { siteConfig } from "#lib/data/site.ts";

export const load: PageLoad = () => {
    return {
        title: `${siteConfig.edicion} | ${siteConfig.lema}`,
        description: `${siteConfig.edicion}, el ${siteConfig.nombreOrganizacion}. Descubre ${siteConfig.lema} y enciende tu voz.`
    };
};

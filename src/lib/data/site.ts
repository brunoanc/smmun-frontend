const whatsappMessage = `Hola, mi *nombre* es:

*Tengo dudas sobre:*
[] Delegación oficial
[] Datos personales
[] Comités y/o países
[] Proceso de pago
`;

const anio = 2027;
const prueba = import.meta.env?.MODE === "mock";

export const siteConfig = {
    edicion: `SMMUN ${anio}${prueba ? " · Prueba" : ""}`,
    anio,
    lema: "Our Spark",
    nombreOrganizacion: "Modelo de Naciones Unidas del Sureste Mexicano",

    contactos: {
        secretariaGeneral: "secretariageneral@smmun.com",
        contacto: "contacto@smmun.com",
        finanzas: "secretariadefinanzas@smmun.com",
        vinculacion: "vinculacion@smmun.com",
        reglamento: "secretariageneral.smmun@gmail.com",
        whatsapp: {
            numero: "529991110171",
            mensaje: whatsappMessage,
            get url() {
                return `https://wa.me/${this.numero}?text=${encodeURIComponent(this.mensaje)}`;
            }
        }
    }
} as const;

export const nombreEdicion = `${siteConfig.edicion} — ${siteConfig.lema}`;
export const etiquetaEdicion = `${siteConfig.edicion} - ${siteConfig.lema}`;

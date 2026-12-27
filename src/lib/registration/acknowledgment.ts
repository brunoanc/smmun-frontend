import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, setCharacterSpacing } from "pdf-lib";
import fonts from "virtual:acknowledgment-fonts";
import { siteConfig } from "../data/site.ts";
import type { Confirmation } from "./submission.ts";

export type Acknowledgment = Confirmation & { edition: string; faculty?: boolean };

export async function downloadAcknowledgment({ edition: editionName, folio, receivedOn, faculty, waitlisted }: Acknowledgment) {
    if (!receivedOn) throw new Error("missing_receipt_date");
    const date = receivedOn.split("-").reverse().join("/");

    const pdf = await PDFDocument.create();
    const page = pdf.addPage([612, 396]);
    pdf.registerFontkit(fontkit);
    const regular = await pdf.embedFont(fonts.regular, { subset: true, features: { lnum: true }, customName: "SMMUNSans-Medium" });
    const bold = await pdf.embedFont(fonts.bold, { subset: true, features: { lnum: true }, customName: "SMMUNSans-Bold" });
    const title = await pdf.embedFont(fonts.title, { subset: true });
    const signature = await pdf.embedFont(fonts.signature, { subset: true });

    const characters = new Set(bold.getCharacterSet());
    if (Array.from(folio).some(char => !characters.has(char.codePointAt(0)!))) throw new Error("unsupported_folio");

    const navy = rgb(25 / 255, 15 / 255, 91 / 255);
    const blue = rgb(0, 96 / 255, 138 / 255);
    const yellow = rgb(253 / 255, 202 / 255, 64 / 255);
    const muted = rgb(.35, .33, .42);
    const type = faculty ? "Registro de faculty" : "Registro de delegaciones";
    const edition = editionName.normalize("NFC");
    const heading = Array.from(edition, char => {
        const code = char.codePointAt(0)!;
        return characters.has(code) ? char : `[U+${code.toString(16).toUpperCase().padStart(4, "0")}]`;
    }).join("");

    pdf.setTitle(`Acuse de recibo - ${type} - ${edition}`);
    pdf.setAuthor(siteConfig.nombreOrganizacion);
    pdf.setLanguage("es-MX");
    page.setFont(regular);

    page.drawRectangle({ x: 0, y: 306, width: 612, height: 90, color: navy });
    let headerX = 40;
    try {
        const logo = await fetch("/web-app-manifest-512x512.png", { signal: AbortSignal.timeout(5000) });
        if (logo.ok) {
            page.drawImage(await pdf.embedPng(await logo.arrayBuffer()), { x: 27, y: 313, width: 76, height: 76 });
            headerX = 116;
        }
    } catch {
        // El acuse sigue disponible aunque falle la carga del logotipo.
    }

    const currentEdition = edition === siteConfig.edicion || edition.startsWith(siteConfig.edicion + " ");
    const editionSize = Math.min(18, 360 / (bold.widthOfTextAtSize(heading, 1) + .12 * heading.length));
    page.pushOperators(setCharacterSpacing(.12 * editionSize));
    page.drawText(heading, { x: headerX, y: currentEdition ? 360 : 345, font: bold, size: editionSize, color: rgb(1, 1, 1) });
    page.pushOperators(setCharacterSpacing(0));

    if (currentEdition) {
        page.drawText(siteConfig.lema, { x: headerX, y: 328, font: signature, size: 30, color: yellow });
    }

    const spark = "M 0 -24 Q 2 -2 20 0 Q 2 2 0 24 Q -2 2 -20 0 Q -2 -2 0 -24 Z";
    page.drawSvgPath(spark, { x: 541, y: 350, color: rgb(1, .34, .71) });
    page.drawSvgPath(spark, { x: 565, y: 369, scale: .48, color: yellow });
    page.drawSvgPath(spark, { x: 513, y: 335, scale: .35, color: rgb(.4, .89, 1) });

    page.drawText(type.toUpperCase(), { x: 40, y: 271, font: bold, size: 10, color: blue });
    page.drawText("Acuse de recibo", { x: 40, y: 237, font: title, size: 30, color: navy });
    if (waitlisted) {
        const status = "En lista de espera";
        const statusX = 572 - bold.widthOfTextAtSize(status, 13);
        page.drawCircle({ x: statusX - 13, y: 249, size: 5, color: yellow });
        page.drawText(status, { x: statusX, y: 244, font: bold, size: 13, color: navy });
    }

    page.drawRectangle({ x: 40, y: 137, width: 532, height: 78, color: rgb(.97, .965, .985) });
    page.drawRectangle({ x: 40, y: 137, width: 4, height: 78, color: yellow });
    page.drawText(faculty ? "Folio de faculty" : "Folio de la solicitud", { x: 60, y: 189, font: bold, size: 11, color: muted });
    const size = Math.min(19, 492 / bold.widthOfTextAtSize(folio, 1));
    page.drawText(folio, { x: 60, y: 159, font: bold, size, color: navy });

    const next = waitlisted ? "Te avisaremos por correo si se libera un lugar."
        : faculty ? "Cuando se apruebe el pago, cada integrante deberá completar su registro de delegaciones."
        : "El Comité Organizador te comunicará tu asignación una vez confirmada.";
    page.drawText(next, { x: 40, y: 90, size: 12, color: navy, maxWidth: 532, lineHeight: 16 });
    page.drawLine({ start: { x: 40, y: 49 }, end: { x: 572, y: 49 }, color: rgb(.87, .86, .91) });
    page.drawText(siteConfig.contactos.contacto, { x: 40, y: 25, size: 10, font: bold, color: blue });
    page.drawText(date, { x: 572 - regular.widthOfTextAtSize(date, 10), y: 25, size: 10, color: muted });

    const file = new Blob([new Uint8Array(await pdf.save())], { type: "application/pdf" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = `acuse-smmun-${faculty ? "faculty" : "delegaciones"}-${folio.replace(/[^a-z0-9_-]/gi, "-").slice(0, 80)}.pdf`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30_000);
}

import { siteConfig } from "../data/site.ts";
import { validReceiptRequirements, type ReceiptRequirements } from "./validation.ts";

export const money = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
export const timeout = { status: 15_000, delegation: 35_000, facultySubmit: 45_000 };

export type Closed = { open: false; state: "closed" | "upcoming" };
type Active = { open: true; state: "open" | "waitlist"; edition: string };
export type Availability = Closed | Active;
export type Open = Active & {
    instructions: string; paymentRevision?: string; clabe?: string | null; privacyUrl: string;
    requirements: ReceiptRequirements;
};

export const positiveInteger = (n: number) => Number.isSafeInteger(n) && n > 0;

export function validAvailability(value: unknown): value is Availability {
    const status = value as Availability;
    if (status?.open === false) return status.state === "closed" || status.state === "upcoming";
    return status?.open === true && (status.state === "open" || status.state === "waitlist")
        && status.edition === siteConfig.edicion;
}

export function validRegistrationStatus(status: Open | Closed, paymentRequired = true) {
    if (!validAvailability(status)) return false;
    if (!status.open) return true;
    return typeof status.instructions === "string" && typeof status.privacyUrl === "string"
        && (status.paymentRevision === undefined ? !paymentRequired
            : typeof status.paymentRevision === "string" && !!status.paymentRevision.trim())
        && validReceiptRequirements(status.requirements);
}

export function paymentChanged(before: Open, next: Open) {
    const previous = new Set(before.requirements.receiptExtensions);
    const current = new Set(next.requirements.receiptExtensions);
    return before.instructions !== next.instructions
        || (before.clabe ?? "") !== (next.clabe ?? "")
        || before.requirements.maxReceiptBytes !== next.requirements.maxReceiptBytes
        || previous.size !== current.size || [...previous].some(ext => !current.has(ext));
}

import { siteConfig } from "../data/site.ts";
import { positiveInteger, timeout, validRegistrationStatus, type Closed, type Open } from "./status.ts";

export type FacultyStatus = Closed | Open & {
    state: "open"; rulesUrl?: string | null; rulesVersion?: string | null; unitAmount: number; paymentRevision: string;
    requirements: { minRosterSize: number; minExpansionSize: number };
};

export function validFacultyStatus(value: unknown): value is FacultyStatus {
    const status = value as FacultyStatus;
    if (!validRegistrationStatus(status)) return false;
    if (!status.open) return true;
    const { minRosterSize, minExpansionSize } = status.requirements;
    // Evita crear una cantidad ilimitada de campos ante una respuesta errónea.
    return status.state === "open" && positiveInteger(status.unitAmount)
        && positiveInteger(minRosterSize) && positiveInteger(minExpansionSize)
        && minRosterSize <= 1000 && minExpansionSize <= 1000;
}

export const facultyApi = import.meta.env?.VITE_FACULTY_API_URL?.replace(/\/$/, "");

export async function facultyStatus(): Promise<FacultyStatus> {
    if (import.meta.env?.VITE_ENABLE_REGISTRATION !== "true" || !facultyApi) return { open: false, state: "closed" };
    const res = await fetch(facultyApi + "/status", { cache: "no-store", signal: AbortSignal.timeout(timeout.status) });
    if (!res.ok) throw new Error("unavailable");
    const status: FacultyStatus = await res.json();
    if (!validFacultyStatus(status)) throw new Error("unavailable");
    return status;
}

export type Fees = {
    edition: string; individual: number | null; codelegation: number | null;
    officialPerPerson: number | null; minRosterSize: number;
};

export async function registrationFees(): Promise<Fees | undefined> {
    if (!facultyApi) return;
    const response = await fetch(facultyApi + "/fees", { cache: "no-store", signal: AbortSignal.timeout(timeout.status) });
    if (!response.ok) return;
    const fees: Fees = await response.json();
    if (fees?.edition === siteConfig.edicion && positiveInteger(fees.minRosterSize)) return fees;
}

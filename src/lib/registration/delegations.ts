import { positiveInteger, timeout, validAvailability, validRegistrationStatus, type Availability, type Closed, type Open } from "./status.ts";

export type Option = {
    id: string; name: string; abbreviation: string; emoji: string; type: string;
    committee: string; committeeName: string; committeeEmoji: string;
};
export type RegistrationStatus = Closed | Open & {
    startsOn: string; amount: number | null; paymentRequired: boolean; rulesUrl?: string | null; rulesVersion: string;
    consentVersion: string; options: Option[];
    requirements: { minAge: number; maxAge: number | null; maxCommitteePreferences: number; maxDelegationPreferences: number };
};

export const delegationApi = import.meta.env?.VITE_DELEGATION_API_URL?.replace(/\/$/, "");

export async function delegationRequest(path: string, init?: RequestInit) {
    if (import.meta.env?.VITE_ENABLE_REGISTRATION !== "true" || !delegationApi) {
        if (path.startsWith("status")) return { open: false, state: "closed" };
        throw new Error("unavailable");
    }
    const response = await fetch(delegationApi + "/" + path, { cache: "no-store", ...init, signal: AbortSignal.timeout(timeout.delegation) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error ?? "unavailable");
    return result;
}

export async function delegationAvailability(): Promise<Availability> {
    const status = await delegationRequest("status");
    if (!validAvailability(status)) throw new Error("unavailable");
    return status;
}

export function validDelegationStatus(value: unknown): value is RegistrationStatus {
    const status = value as RegistrationStatus;
    if (!validRegistrationStatus(status, status?.open && status.paymentRequired)) return false;
    if (!status.open) return true;

    if (typeof status.startsOn !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(status.startsOn)
        || !Number.isFinite(Date.parse(status.startsOn)) || !new Date(status.startsOn).toISOString().startsWith(status.startsOn)) return false;

    const year = Number(status.startsOn.slice(0, 4));
    const { minAge, maxAge, maxCommitteePreferences, maxDelegationPreferences } = status.requirements;
    const required = ["id", "committee", "committeeName", "committeeEmoji", "name", "abbreviation", "emoji", "type"] as const;
    return positiveInteger(minAge) && minAge < year
        && (maxAge === null || (positiveInteger(maxAge) && maxAge >= minAge && maxAge < year))
        && positiveInteger(maxCommitteePreferences) && positiveInteger(maxDelegationPreferences)
        && typeof status.rulesVersion === "string" && !!status.rulesVersion.trim()
        && typeof status.consentVersion === "string" && !!status.consentVersion.trim()
        && typeof status.paymentRequired === "boolean"
        && (status.amount === null || positiveInteger(status.amount) || (!status.paymentRequired && status.amount === 0))
        && Array.isArray(status.options) && status.options.every(option =>
            required.every(key => typeof option?.[key] === "string" && option[key].trim()));
}

export async function delegationStatus(people: number, official: boolean): Promise<RegistrationStatus> {
    const status = await delegationRequest(`status?people=${people}&official=${official}`);
    if (!validDelegationStatus(status)) throw new Error("unavailable");
    return status;
}

export const fields = [
    ["firstName", "Nombre(s)", "text", "given-name"], ["lastName", "Apellido(s)", "text", "family-name"],
    ["birthDate", "Fecha de nacimiento", "date"], ["email", "Correo electrónico", "email"],
    ["phone", "Número de celular", "tel"], ["school", "Nombre completo de tu escuela de procedencia", "text", "organization"],
    ["level", "Escolaridad", "select"],
    ["emergencyName", "En caso de emergencia, ¿a quién podemos contactar?", "text", "name"], ["emergencyRelation", "Parentesco", "text"],
    ["emergencyPhone", "Celular", "tel"],
    ["specificNeeds", "¿Tienes alguna necesidad específica que debamos conocer?", "textarea"]
] as const;
export const levels = ["Secundaria", "Preparatoria/bachillerato", "Técnico superior universitario",
    "Universidad/licenciatura", "Maestría", "Doctorado", "Otro equivalente"];
const meridaDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Merida", year: "numeric", month: "2-digit", day: "2-digit"
});

export function todayInMexico() {
    const parts = meridaDate.formatToParts(new Date());
    const { year, month, day } = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
    return `${year}-${month}-${day}`;
}

export function birthDateRange(startsOn: string, minAge: number, maxAge: number | null) {
    function cutoff(years: number, followingDay = false) {
        const date = new Date(startsOn);
        const month = date.getUTCMonth();
        date.setUTCFullYear(date.getUTCFullYear() - years);
        if (date.getUTCMonth() !== month) date.setUTCDate(0);
        if (followingDay) date.setUTCDate(date.getUTCDate() + 1);
        return date.toISOString().slice(0, 10);
    }

    return { min: maxAge === null ? "" : cutoff(maxAge + 1, true), max: cutoff(minAge) };
}

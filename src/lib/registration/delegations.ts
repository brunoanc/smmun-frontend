export type Option = { id: string; name: string; committee: string; type: string };
export type RegistrationStatus = { open: false } | {
    open: true; edition: string; startsOn: string; amount: number | null; instructions: string;
    financeEmail: string; rulesUrl: string; privacyUrl: string; rulesVersion: string; privacyVersion: string;
    consentVersion: string; medicalConsent: string; guardianConsent: string; hasCapacity: boolean; options: Option[];
};

const api = import.meta.env.VITE_ENABLE_REGISTRATION === "true"
    ? import.meta.env.VITE_DELEGATION_API_URL?.replace(/\/$/, "")
    : undefined;

export async function delegationRequest(path: string, init?: RequestInit) {
    if (!api) {
        if (path.startsWith("status")) return { open: false };
        throw new Error("unavailable");
    }
    const response = await fetch(api + "/" + path, { ...init, signal: AbortSignal.timeout(35_000) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error ?? "unavailable");
    return result;
}

export const fields = [
    ["firstName", "Nombres", "text"], ["lastName", "Apellidos", "text"],
    ["birthDate", "Fecha de nacimiento", "date"], ["email", "Correo electrónico", "email"],
    ["phone", "Teléfono", "tel"], ["school", "Institución educativa", "text"],
    ["level", "Nivel educativo", "select"],
    ["emergencyName", "Nombre del contacto de emergencia", "text"], ["emergencyRelation", "Parentesco o relación", "text"],
    ["emergencyPhone", "Teléfono de emergencia", "tel"], ["accessibility", "Necesidades de accesibilidad", "textarea"],
    ["allergies", "Alergias y restricciones alimentarias", "textarea"], ["medical", "Información médica relevante", "textarea"]
] as const;
export const levels = ["Secundaria", "Preparatoria/bachillerato", "Técnico superior universitario",
    "Universidad/licenciatura", "Maestría", "Doctorado", "Otro equivalente"];
export const todayInMexico = () => new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Mexico_City", year: "numeric", month: "2-digit", day: "2-digit"
}).format(new Date());
export const yearsEarlier = (value: string, years: number) =>
    String(Number(value.slice(0, 4)) - years).padStart(4, "0") + value.slice(4);

export type FacultyStatus = { open: false } | {
    open: true; edition: string; unitAmount: number; instructions: string; privacyUrl: string; privacyVersion: string
};

const api = import.meta.env.VITE_ENABLE_REGISTRATION === "true"
    ? import.meta.env.VITE_FACULTY_API_URL?.replace(/\/$/, "")
    : undefined;

export async function facultyStatus(): Promise<FacultyStatus> {
    if (!api) return { open: false };
    const res = await fetch(api + "/status", { cache: "no-store", signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error("unavailable");
    return res.json();
}

export async function submitFaculty(payload: object, receipt: File, key: string) {
    if (!api) throw new Error("unavailable");
    const body = new FormData();
    body.set("payload", JSON.stringify(payload));
    body.set("receipt", receipt);
    const response = await fetch(api + "/submit", {
        method: "POST", headers: { "Idempotency-Key": key }, body, signal: AbortSignal.timeout(45000)
    });
    const result: { folio?: string; error?: string; field?: string; status?: FacultyStatus } = await response.json();
    if (!response.ok && !result.error) throw new Error("unavailable");
    return result;
}

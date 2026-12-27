import { timeout } from "./status.ts";

export type Confirmation = { folio: string; waitlisted: boolean; receivedOn: string | undefined };
type SubmissionStatus = { state: "pending" | "rejected" } | ({ state: "received" } & Confirmation);

export function readConfirmation(result: unknown, faculty: boolean): Confirmation | undefined {
    if (!result || typeof result !== "object" || !("folio" in result)
        || typeof result.folio !== "string" || !result.folio.trim()) return;
    const waitlisted = faculty ? false : "waitlisted" in result ? result.waitlisted : undefined;
    if (typeof waitlisted !== "boolean") return;

    // Una fecha inválida impide emitir el acuse, pero el folio sigue confirmado.
    const date = "receivedOn" in result ? result.receivedOn : undefined;
    const receivedOn = typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)
        && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().startsWith(date) ? date : undefined;
    return { folio: result.folio, waitlisted, receivedOn };
}

export async function submitRegistration(api: string, key: string, body: FormData, faculty: boolean) {
    const response = await fetch(api + "/submit", {
        method: "POST", headers: { "Idempotency-Key": key }, body,
        signal: AbortSignal.timeout(faculty ? timeout.facultySubmit : timeout.delegation)
    });
    const result: { state?: unknown; error?: unknown; folio?: unknown; field?: unknown; status?: unknown } = await response.json();
    if ([200, 201].includes(response.status) && !result?.error && !result?.state) {
        const confirmation = readConfirmation(result, faculty);
        if (confirmation) return { confirmation };
    }
    if (response.status >= 400 && response.status < 500 && response.status !== 429
        && result?.state === "rejected" && typeof result.error === "string" && result.error.trim()
        && result.error !== "key_conflict" && result.error !== "rate_limited" && !("folio" in result)) {
        return { error: result.error, field: typeof result.field === "string" ? result.field : undefined,
            status: result.status };
    }
    if (result?.error === "key_conflict") return { notice: "Esta referencia corresponde a otros datos. Consulta el estado del envío original y comunícate con el Comité Organizador antes de enviar otra solicitud." };
    if (response.status === 429) return { notice: "Espera un minuto antes de consultar el estado de tu solicitud." };
    return { notice: "Aún no pudimos confirmar tu solicitud. Consulta el estado del envío en unos momentos." };
}

export async function submissionStatus(api: string | undefined, key: string, faculty: boolean): Promise<SubmissionStatus> {
    if (!api) throw new Error("unavailable");
    const response = await fetch(api + "/submission-status", {
        method: "POST", headers: { "Idempotency-Key": key }, cache: "no-store", signal: AbortSignal.timeout(timeout.status)
    });
    if (response.status !== 200) throw new Error("unavailable");
    const result = await response.json();
    if (result?.error) throw new Error("unavailable");
    if (result?.state === "pending" || (result?.state === "rejected" && !("folio" in result))) return result;
    if (result?.state === "received") {
        const confirmation = readConfirmation(result, faculty);
        if (confirmation) return { state: "received", ...confirmation };
    }
    throw new Error("unavailable");
}

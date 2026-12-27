export const draftPrefix = "smmun/registro/v1/";
export const draftChanges = new EventTarget();
export const draftHours = 24;
const lifetime = draftHours * 60 * 60 * 1000;
const stores = ["sessionStorage", "localStorage"] as const;
type DraftStorage = typeof stores[number];

export type Draft<T> = {
    name: string;
    storage?: DraftStorage;
    revision: string;
    expiresAt: number;
    submitted: boolean;
    data?: T;
};

export async function withDraftLock<T>(key: string, update: (storage: DraftStorage) => T, storage?: DraftStorage) {
    if (storage === "sessionStorage") return update(storage);
    let acquired = false;
    try {
        if (navigator.locks) return await navigator.locks.request(key, () => {
            acquired = true;
            return update("localStorage");
        });
    } catch (error) {
        // Chromium puede exponer la API aunque el navegador bloquee el almacenamiento.
        if (acquired || !(error instanceof DOMException && error.name === "SecurityError")) throw error;
    }
    // Sin exclusión mutua, no modificar ni reemplazar un borrador compartido.
    if (storage === "localStorage") throw new Error("lock_unavailable");
    return update("sessionStorage");
}

function read<T>(name: string, storage: DraftStorage): Draft<T> | undefined {
    const raw = window[storage].getItem(name);
    if (!raw) return;
    try {
        const { revision, expiresAt, submitted, data } = JSON.parse(raw);
        if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) return;
        const reference = data?.retryKey || revision;
        if (typeof reference !== "string" || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(reference)) return;
        const pending = !!(submitted || data?.retryKey);
        if (data?.retryKey) {
            delete data.retryKey;
            delete data.retryContext;
            delete data.retryHash;
        }
        return { name, storage, revision: reference, expiresAt, submitted: pending, data };
    } catch { return; }
}

export function listDrafts<T>(prefix: string) {
    const drafts: Draft<T>[] = [];
    for (const storage of stores) {
        try {
            for (const name of Object.keys(window[storage])) {
                if (!name.startsWith(prefix)) continue;
                const draft = read<T>(name, storage);
                if (draft) drafts.push(draft);
            }
        } catch { /* El navegador puede bloquear cada almacenamiento por separado. */ }
    }
    // Un envío sin resolver tiene prioridad sobre el progreso de otra pestaña.
    return drafts.sort((a, b) => Number(b.submitted) - Number(a.submitted));
}

export function isCurrent(name: string, draft?: Draft<unknown>) {
    if (draft && !draft.storage) return true;
    if (draft?.storage === "sessionStorage" && !draft.submitted) {
        try {
            if (read(name, "localStorage")?.submitted) return false;
        } catch { /* La sesión puede seguir disponible aunque se bloquee el almacenamiento local. */ }
    }
    const current = read(name, draft?.storage ?? "localStorage");
    return current?.revision === draft?.revision && current?.submitted === draft?.submitted;
}

export function writeDraft(storage: DraftStorage, name: string, draft: Omit<Draft<unknown>, "name" | "storage"> | null, rejectedRevision?: string) {
    if (draft) window[storage].setItem(name, JSON.stringify(draft));
    else window[storage].removeItem(name);

    // El navegador solo envía el evento storage a otros documentos.
    draftChanges.dispatchEvent(new CustomEvent("change", { detail: { name, storage, rejectedRevision } }));
}

export function saveDraft<T>(storage: DraftStorage, name: string, data: T, submissionKey?: string, expiresAt = Date.now() + lifetime): Draft<T> {
    const draft = { revision: submissionKey ?? crypto.randomUUID(), expiresAt, submitted: !!submissionKey, data };
    writeDraft(storage, name, draft);
    scheduleCleanup(expiresAt - Date.now());
    return { ...draft, name, storage };
}

export function temporaryReference(name: string, revision: string): Draft<never> {
    const draft = { revision, submitted: true, expiresAt: Date.now() + lifetime };
    try {
        writeDraft("sessionStorage", name, draft);
        scheduleCleanup(lifetime);
        return { ...draft, name, storage: "sessionStorage" };
    } catch { return { ...draft, name }; }
}

export function resolveDraft<T>(draft: Draft<T>, outcome: "received" | "unseen" | "rejected") {
    if (!draft.storage) return;
    return withDraftLock(draft.name, storage => {
        const current = read<T>(draft.name, storage);
        if (!current?.submitted || current.revision !== draft.revision) return;
        if (outcome === "unseen") {
            if (current.data) saveDraft(storage, draft.name, undefined, current.revision, current.expiresAt);
            return;
        }
        if (outcome === "rejected" && current.data) return saveDraft(storage, draft.name, current.data, undefined, current.expiresAt);
        writeDraft(storage, draft.name, null, outcome === "rejected" ? current.revision : undefined);
    }, draft.storage);
}

let timer: number | undefined;
function scheduleCleanup(delay: number) {
    if (timer === undefined) timer = window.setTimeout(clearExpiredDrafts, Math.min(delay, lifetime));
}

export function clearExpiredDrafts() {
    window.clearTimeout(timer);
    timer = undefined;
    let next = Infinity;
    for (const storage of stores) {
        try {
            for (const name of Object.keys(window[storage])) {
                if (!name.startsWith(draftPrefix)) continue;
                const draft = read(name, storage);
                if (draft) next = Math.min(next, draft.expiresAt - Date.now());
                else void withDraftLock(name, () => {
                    if (read(name, storage)) return;
                    window[storage].removeItem(name);
                    window.dispatchEvent(new StorageEvent("storage", { key: name }));
                }, storage).catch(() => { /* El navegador bloqueó el almacenamiento o el acceso exclusivo. */ });
            }
        } catch { /* Almacenamiento bloqueado. */ }
    }
    if (Number.isFinite(next)) scheduleCleanup(next);
}

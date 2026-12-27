const receiptTypes: Record<string, readonly string[]> = {
    "pdf": ["application/pdf"],
    "png": ["image/png"],
    "jpg": ["image/jpeg", "image/jpg", "image/pjpeg"],
    "jpeg": ["image/jpeg", "image/jpg", "image/pjpeg"],
    "webp": ["image/webp"]
};

export function registrationDocumentUrl(value: unknown) {
    const url = typeof value === "string" ? value.trim() : "";
    if (/^\/(?!\/)[^\\\s]+$/.test(url)) return url;
    if (!/^https?:\/\/\S+$/i.test(url)) return "";
    try {
        new URL(url);
        return url;
    } catch {
        return "";
    }
}

export function isValidEmail(value: string): boolean {
    const email = value.trim();
    if (email.length > 254) return false;
    const parts = email.split('@');
    if (parts.length !== 2) return false;
    const [local, domain] = parts;
    const labels = domain.split('.');
    return local.length <= 64 && /^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+$/i.test(local) && !local.startsWith('.') && !local.endsWith('.') && !local.includes('..')
        && labels.length > 1 && labels.every(label => /^[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?$/i.test(label) && label.length <= 63)
        && /^(?:[A-Z]{2,}|xn--[A-Z0-9-]+)$/i.test(labels.at(-1) ?? '');
}

export type ReceiptRequirements = { maxReceiptBytes: number; receiptExtensions: string[] };

export function validReceiptRequirements(r: ReceiptRequirements) {
    return Number.isSafeInteger(r?.maxReceiptBytes) && r.maxReceiptBytes > 0
        && Array.isArray(r.receiptExtensions) && r.receiptExtensions.length > 0
        && r.receiptExtensions.every(ext => typeof ext === "string" && Object.hasOwn(receiptTypes, ext));
}

export function receiptHint(r: ReceiptRequirements) {
    const formats = new Set(r.receiptExtensions.map(ext => ext.toUpperCase()));
    if (formats.has("JPG")) formats.delete("JPEG");
    const labels = new Intl.ListFormat("es-MX", { type: "disjunction" }).format(formats);
    const size = r.maxReceiptBytes >= 1_000_000 ? r.maxReceiptBytes / 1_000_000 + " MB" : r.maxReceiptBytes + " bytes";
    return labels + " de hasta " + size + ".";
}

export function validReceiptType(file: File, r: ReceiptRequirements): string | undefined {
    const extension = file.name.toLowerCase().match(/\.([a-z]+)$/)?.[1];
    if (!extension || !r.receiptExtensions.includes(extension) || !file.size || file.size > r.maxReceiptBytes) return;
    const types = receiptTypes[extension];
    if (!types || (file.type && file.type !== "application/octet-stream" && !types.includes(file.type))) return;
    return types[0];
}

export function validateReceipt(file: File | undefined, r: ReceiptRequirements): string {
    if (!file) return "Adjunta tu comprobante de pago.";
    return validReceiptType(file, r) ? "" : "Selecciona un archivo " + receiptHint(r);
}

import intlTelInput from "intl-tel-input";
import { isValidEmail } from "./validation.ts";

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
let nextErrorId = 0;

export function validDraftFields(data: Record<string, string>, keys: string[]) {
    return !!data && Object.keys(data).length === keys.length && keys.every(key => typeof data[key] === "string");
}

export function validPhoneCountry(value: string) {
    return intlTelInput.getAllCountries().some(country => country.iso2 === value);
}

function isField(target: EventTarget | null): target is Field {
    return target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement ||
        (target instanceof HTMLInputElement && !["radio", "hidden", "search"].includes(target.type));
}

function cleanIdentifier(event: Event) {
    const field = event.target;
    if (field instanceof HTMLInputElement && (field.type === "email" || field.id === "folio" || field.hasAttribute("data-code"))) {
        const clean = field.type === "email" ? field.value.trim() : field.value.replace(/\s/g, "");
        if (clean !== field.value) field.value = clean;
    }
}

function cleanText(field: Field) {
    if (field.hasAttribute("data-selection")) return;
    if (field.type !== "text" && field.type !== "textarea") return;
    const clean = field.type === "textarea" ? field.value.trim() : field.value.trim().replace(/\s+/g, " ");
    if (clean !== field.value) {
        field.value = clean;
        field.dispatchEvent(new Event("input", { bubbles: true }));
    }
}

function inputValue(input: HTMLInputElement) {
    if (input.type === "tel") return intlTelInput.getInstance(input)?.getNumber() || input.value;
    return input.type === "checkbox" ? input.checked : input.files?.[0] ?? input.value;
}

const serverErrors = new WeakMap<HTMLInputElement, { value: ReturnType<typeof inputValue>; message: string }>();

export function showServerError(input: HTMLInputElement, message: string) {
    serverErrors.set(input, { value: inputValue(input), message });
    showFieldError(input, message);
}

function fieldError(field: Field) {
    if (field.hasAttribute("data-selection")) return field.dataset.selection ? "" : "Selecciona una opción.";
    const value = field.value.trim();
    if (field instanceof HTMLInputElement) {
        const rejection = serverErrors.get(field);
        if (rejection) {
            if (rejection.value === inputValue(field)) return rejection.message;
            serverErrors.delete(field);
        }
        if (field.type === "file") return field.validity.valueMissing ? "Adjunta tu comprobante de pago." : field.validationMessage;
        if (field.type === "checkbox") return field.validity.valueMissing ? "Marca esta casilla para continuar." : "";
        if (field.validity.badInput) return "Introduce una fecha válida.";
        if (field.type === "date" && field.validity.rangeOverflow)
            return `Debes tener al menos ${field.dataset.minAge} años al inicio del Modelo.`;
        if (field.type === "date" && field.validity.rangeUnderflow)
            return `Debes tener como máximo ${field.dataset.maxAge} años al inicio del Modelo.`;
    }
    if (!value && field.required)
        return field instanceof HTMLSelectElement ? "Selecciona una opción." : "Completa este campo.";
    if (field.type === "email" && !isValidEmail(value)) return "El correo no es válido.";
    if (field.id === "folio" && !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(value))
        return "Revisa el folio que recibiste en el acuse de alta.";
    if (field.validity.patternMismatch || field.validity.tooShort) return "Verifica el formato del código individual.";
    return field.validationMessage;
}

export function showFieldError(field: Field, message = fieldError(field)) {
    const container = field.closest(".phone-field, .search-select, label");
    if (!container) return;
    let feedback = container.querySelector(".field-error");
    const descriptions = new Set(field.getAttribute("aria-describedby")?.split(" "));
    if (message) {
        if (!feedback) {
            feedback = document.createElement("span");
            feedback.className = "field-error";
            feedback.id = "registration-error-" + ++nextErrorId;
            feedback.setAttribute("role", "alert");
            container.append(feedback);
        }
        if (feedback.textContent !== message) feedback.textContent = message;
        descriptions.add(feedback.id);
        field.setAttribute("aria-invalid", "true");
    } else {
        if (feedback) {
            descriptions.delete(feedback.id);
            feedback.remove();
        }
        field.removeAttribute("aria-invalid");
    }
    if (descriptions.size) field.setAttribute("aria-describedby", [...descriptions].join(" "));
    else field.removeAttribute("aria-describedby");
    field.toggleAttribute("data-valid", !message && !!field.value.trim() && !field.hasAttribute("data-code"));
}

function feedback(event: Event) {
    const field = event.target;
    if (!isField(field) || !field.willValidate) return;
    if (event.type === "focusout") {
        cleanText(field);
        // Evita que el mensaje desplace el control antes de que se complete el clic.
        if (field.form?.querySelector(":is(button, input, select, textarea, label, a, summary):active")) {
            const controller = new AbortController();
            const finish = () => {
                controller.abort();
                if (field.isConnected) showFieldError(field);
            };
            window.addEventListener("mouseup", finish, { capture: true, signal: controller.signal });
            window.addEventListener("pointercancel", finish, { capture: true, signal: controller.signal });
            window.addEventListener("blur", finish, { signal: controller.signal });
            return;
        }
    }
    if (event.type === "input" && field.hasAttribute("data-selection")) return;
    if (event.type === "input" && !field.hasAttribute("aria-invalid")) {
        field.removeAttribute("data-valid");
        return;
    }
    if (event.type === "change" && field.type !== "file") return;
    showFieldError(field);
}

export const fieldValidation = { oninputcapture: cleanIdentifier, onfocusout: feedback, oninput: feedback, onchange: feedback };

export function focusField(field: HTMLElement) {
    const details = field.closest("details");
    if (details) details.open = true;
    field.focus({ preventScroll: true });
    (field.closest(".phone-field, .search-select, label") ?? field).scrollIntoView({ block: "start" });
}

export function validateForm(form: HTMLFormElement) {
    let first: Field | undefined;
    for (const field of form.elements) {
        if (!isField(field) || !field.willValidate) continue;
        cleanText(field);
        const message = fieldError(field);
        showFieldError(field, message);
        if (message) first ??= field;
    }
    if (first) focusField(first);
    return !first;
}

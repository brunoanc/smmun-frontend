import intlTelInput, { type Iso2 } from "intl-tel-input";
import { es } from "intl-tel-input/locale";
import { showFieldError } from "#lib/registration/fieldValidation.ts";

let phoneUtils: Promise<boolean> | undefined;

// La biblioteca solo intenta cargar las utilidades una vez por página, incluso si falla.
export function loadPhoneUtils() {
    return phoneUtils ??= intlTelInput.attachUtils(() => import("intl-tel-input/utils"))
        .then(() => !!intlTelInput.utils, () => false);
}

export function formatPhone(number: string) {
    return intlTelInput.utils?.formatNumber(number, undefined, "INTERNATIONAL") || number;
}

// Acción para validar celulares con intl
export function intlPhone(node: HTMLInputElement, country: Iso2 | undefined, onNumber: (number: string, country?: Iso2) => void) {
    // Inicializar intl
    const intl = intlTelInput(node, {
        initialCountry: country ?? "mx",
        // El modo estricto puede recortar un número pegado según el país anterior.
        strictMode: false,
        customPlaceholder: (example, country) => country?.iso2 === "mx" ? "999 123 4567" : example,
        countryNameLocale: "es",
        uiTranslations: es,
        hiddenInputs: null
    });

    let ready = false;
    let loadingMessage = "Espera a que se cargue la validación del teléfono.";
    function validarCelular(event?: Event) {
        node.value = node.value.replace(/[^0-9() +.-]/g, "");
        const valid = ready && intl.isValidNumber();
        const message = ready ? "El número de celular no es válido." : loadingMessage;
        node.setCustomValidity(!node.value || valid ? "" : message);
        // Al montar, el widget muestra el formato nacional antes de cargar las utilidades.
        if (event || valid) onNumber(valid ? intl.getNumber() : node.value, intl.getSelectedCountry()?.iso2);
    }

    function refreshPhone(event?: Event) {
        if (!node.isConnected) return;
        validarCelular(event);
        // intl-tel-input emite otro evento input después de countrychange.
        if (node.matches("[aria-invalid], [data-valid]")) queueMicrotask(() => showFieldError(node));
    }

    node.addEventListener("input", validarCelular);
    node.addEventListener("countrychange", refreshPhone);
    validarCelular();
    loadPhoneUtils().then(loaded => {
        ready = loaded;
        if (!loaded) loadingMessage = "No se pudo validar el teléfono. Recarga la página.";
        refreshPhone();
    });

    return {
        destroy() {
            node.removeEventListener("input", validarCelular);
            node.removeEventListener("countrychange", refreshPhone);
            intl.destroy();
        }
    };
}

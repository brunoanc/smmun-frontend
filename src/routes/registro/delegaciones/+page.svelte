<script lang="ts">
    import { onMount, tick } from "svelte";
    import intlTelInput, { type Iso2 } from "intl-tel-input";
    import { siteConfig } from "#lib/data/site.ts";
    import { delegationApi, delegationAvailability, delegationRequest, delegationStatus, fields, levels, todayInMexico, birthDateRange } from "#lib/registration/delegations.ts";
    import type { RegistrationStatus } from "#lib/registration/delegations.ts";
    import type { Confirmation } from "#lib/registration/submission.ts";
    import SearchSelect from "#lib/components/SearchSelect.svelte";
    import CommitteeCarousel from "#lib/components/CommitteeCarousel.svelte";
    import { committeeOption, delegationOptions } from "#lib/registration/preferenceOptions.ts";
    import RegistrationReceipt from "#lib/components/RegistrationReceipt.svelte";
    import RegistrationConsent from "#lib/components/RegistrationConsent.svelte";
    import RegistrationFolio from "#lib/components/RegistrationFolio.svelte";
    import { formatPhone, loadPhoneUtils } from "#lib/actions/intlPhone.ts";
    import RegistrationPhone from "#lib/components/RegistrationPhone.svelte";
    import { fieldValidation, focusField, showFieldError, validateForm, validDraftFields, validPhoneCountry } from "#lib/registration/fieldValidation.ts";
    import { money, paymentChanged, type Availability } from "#lib/registration/status.ts";
    import { isValidEmail, receiptHint, validateReceipt } from "#lib/registration/validation.ts";
    import RegistrationPrivacy from "#lib/components/RegistrationPrivacy.svelte";
    import RegistrationPage from "#lib/components/RegistrationPage.svelte";

    type Person = Record<string, string>;
    type Preference = { committee: string; ids: string[] };
    const needsLimit = 1000;
    const birthDateFormat = new Intl.DateTimeFormat("es-MX", { dateStyle: "long", timeZone: "UTC" });
    const steps = ["Modalidad", "Datos personales", "Preferencias", "Pago y revisión"];
    const ordinal = (index: number) => ["Primera", "Segunda", "Tercera"][index] ?? `${index + 1}.ª`;
    const placeholders: Record<string, string> = {
        email: "ejemplo@dominio.com",
        school: "Ejemplo: Facultad de Derecho UADY",
        emergencyName: "Nombre completo",
        specificNeeds: "Ejemplo: padecimientos, alergias, tratamientos en curso u otros"
    };
    const fullName = (person: Person) => (person.firstName + " " + person.lastName).trim();
    const empty = (): Person => Object.fromEntries([...fields.map(([key]) => [key, ""]), ["otherLevel", ""]]);
    const messages: Record<string, string> = {
        invalid_codes: "Verifica que los códigos estén vigentes. En una codelegación, deben ser distintos y corresponder a la misma delegación oficial.",
        get invalid_receipt() { return status?.open ? "No se pudo validar el comprobante. Adjunta otro archivo " + receiptHint(status.requirements) : "Revisa tu comprobante."; },
        too_large: "El envío supera el tamaño permitido. Revisa el archivo adjunto.",
        receipt_required: "Verifica si corresponde adjuntar un comprobante de pago.",
        preferences_changed: "El catálogo se actualizó. Revisa las preferencias seleccionadas.",
        preferences_removed: "El catálogo cambió y se quitaron las opciones que ya no están disponibles. Revisa tus preferencias antes de continuar.",
        review_changed: "Las condiciones del registro se actualizaron. Revisa la información antes de volver a enviar la solicitud.",
        ineligible: "Verifica que la fecha de nacimiento de cada participante cumpla el requisito de edad.",
        invalid_field: "Completa o corrige los datos de cada participante.",
        invalid_submission: "Revisa los datos y la aceptación del reglamento antes de volver a enviar la solicitud.",
        upload_failed: "No se pudo guardar el comprobante. Vuelve a intentarlo.",
        submission_rejected: "No se registró tu solicitud. Revisa los datos antes de volver a enviarla.",
        rate_limited: "Se alcanzó el límite de intentos. Vuelve a intentarlo en un minuto.",
        closed: "El Comité Organizador cerró el registro de delegaciones.",
    };
    let step = $state(0);
    let editing = $state<{ people: number; official: boolean }>();
    let people = $state(1);
    let official = $state(false);
    const returnToReview = $derived(editing && editing.people === people && editing.official === official);
    let participants = $state([empty(), empty()]);
    let phoneCountries = $state<Record<string, Iso2>>({});
    const names = $derived(participants.slice(0, people).map(person => person.firstName.trim()));
    let codes = $state(["", ""]);
    let verifiedCodes = $state(["", ""]);
    let autofilledNames = $state<({ code: string; firstName: string; lastName: string } | null)[]>([]);
    const duplicateCode = $derived(people === 2 && !!verifiedCodes[0] && verifiedCodes[0] === verifiedCodes[1]);
    let validating = $state([false, false]);
    const checkingCodes = $derived(step === 1 && official && validating.slice(0, people).some(Boolean));
    let delegationNames = $state(["", ""]);
    const codeInputs = $state<HTMLInputElement[]>([]);
    const codeButtons = $state<HTMLButtonElement[]>([]);
    let preferences = $state<Preference[]>([]);
    let status = $state<RegistrationStatus>();
    let busy = $state(true);
    let availability = $state<Availability>();
    let error = $state("");
    let reviewNotice = $state("");
    let title = $state<HTMLElement>();
    let errorBox = $state<HTMLElement>();
    let accepted = $state(false);
    let receiptFiles = $state<FileList>();
    let receiptRevision = $state(0);
    let paymentUpdated = $state(false);
    const receipt = $derived(receiptFiles?.[0]);
    let result = $state<Confirmation>();
    const waiting = $derived(status?.open && status.state === "waitlist");
    const options = $derived(status?.open ? status.options : []);
    const committees = $derived(new Map(options.map(option => [option.committee, option])));
    const committeeOptions = $derived(Array.from(committees.values(), committeeOption));
    const birthDates = $derived(status?.open
        ? birthDateRange(status.startsOn, status.requirements.minAge, status.requirements.maxAge)
        : { min: "", max: "" });
    const delegationLimit = (committee: string) => committee === "Corte IDH" ? 1 : (status?.open ? status.requirements.maxDelegationPreferences : 0);
    const optionsFor = (committee: string) => options.filter(option => option.committee === committee);
    const paymentRequired = $derived(status?.open && status.paymentRequired);

    function snapshot() {
        const active = participants.slice(0, people).map(person =>
            person.level === "Otro equivalente" ? person : { ...person, otherLevel: "" });
        if (!step && people === 1 && !official && !Object.values(active[0]).some(Boolean)
            && !preferences.some(choice => choice.committee)) return;

        const activeCodes = official ? codes.slice(0, people) : [];
        return {
            step, people, official, participants: active, phoneCountries, codes: activeCodes,
            autofilledNames: activeCodes.map((code, index) => autofilledNames[index]?.code === code ? autofilledNames[index] : null),
            preferences: preferences.map(({ committee, ids }) => ({ committee, ids: Array.from(ids, id => id ?? "") }))
        };
    }

    type DelegationDraft = NonNullable<ReturnType<typeof snapshot>>;
    let registration: ReturnType<typeof RegistrationPage<DelegationDraft>>;

    function validDraft(data: DelegationDraft) {
        return [0, 1, 2, 3].includes(data.step) && [1, 2].includes(data.people) && typeof data.official === "boolean"
            && Array.isArray(data.participants) && data.participants.length === data.people
            && data.participants.every(person => validDraftFields(person, Object.keys(empty())))
            && !!data.phoneCountries && typeof data.phoneCountries === "object" && !Array.isArray(data.phoneCountries)
            && Object.values(data.phoneCountries).every(validPhoneCountry)
            && Array.isArray(data.codes) && data.codes.length === (data.official ? data.people : 0)
            && data.codes.every(code => typeof code === "string")
            && (data.autofilledNames === undefined || (Array.isArray(data.autofilledNames)
                && data.autofilledNames.length === data.codes.length
                && data.autofilledNames.every((name, i) => name === null ||
                    (validDraftFields(name, ["code", "firstName", "lastName"]) && name.code === data.codes[i]))))
            && Array.isArray(data.preferences)
            && data.preferences.every(choice => typeof choice?.committee === "string" && Array.isArray(choice.ids)
                && choice.ids.every(id => typeof id === "string"));
    }

    function eligible(person: Person) {
        return !!person.birthDate && person.birthDate >= birthDates.min && person.birthDate <= birthDates.max && person.birthDate <= todayInMexico();
    }

    function completeParticipant(person: Person) {
        const date = new Date(person.birthDate);
        return fields.every(([key]) => key === "specificNeeds" || person[key].trim())
            && levels.includes(person.level) && (person.level !== "Otro equivalente" || !!person.otherLevel.trim())
            && eligible(person) && Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === person.birthDate
            && isValidEmail(person.email) && [person.phone, person.emergencyPhone].every(number =>
                number.startsWith("+") && intlTelInput.utils?.isValidNumber(number, undefined, intlTelInput.defaults.allowedNumberTypes));
    }

    async function restore(data: DelegationDraft) {
        if (data.step > 1 && !data.official && !await loadPhoneUtils()) throw new Error("phone_validation_unavailable");

        const discarded = await load(data);
        if (!availability?.open) return;

        people = data.people;
        official = data.official;
        participants = [data.participants[0], data.participants[1] ?? empty()];
        phoneCountries = data.phoneCountries;
        codes = [data.codes[0] ?? "", data.codes[1] ?? ""];
        step = data.step;

        autofilledNames = data.autofilledNames ?? [];

        if (!status?.open) {
            preferences = data.preferences;
            step = 0;
            return;
        }

        if (discarded) reviewNotice = messages.preferences_removed;
        else if (official && codes.some(Boolean)) reviewNotice = "Vuelve a validar el código individual de cada participante para continuar.";
        if (step === 3 && (discarded || !validPreferences())) step = 2;
        if (step > 1 && (official || !data.participants.every(completeParticipant))) step = 1;
    }

    function clearReceipt() {
        receiptFiles = undefined;
        receiptRevision++;
        paymentUpdated = false;
    }

    function resetReview() {
        editing = undefined;
        error = reviewNotice = "";
        accepted = false;
        clearReceipt();
        verifiedCodes = ["", ""];
        delegationNames = ["", ""];
        if (official) {
            step = 1;
            reviewNotice = "Vuelve a validar el código individual de cada participante para continuar.";
        }
    }

    function resetForm() {
        status = undefined;
        step = 0;
        people = 1;
        official = false;
        participants = [empty(), empty()];
        phoneCountries = {};
        codes = ["", ""];
        autofilledNames = [];
        preferences = [];
        resetReview();
    }

    async function loadAvailability() {
        const current = status;
        const next = await delegationAvailability();
        if (status === current) availability = next;
    }

    async function load(draft?: DelegationDraft) {
        const next = await delegationStatus(draft?.people ?? people, draft?.official ?? official);
        const before = status;
        status = next;
        if (!next.open) {
            clearReceipt();
            if (!draft) await go(0);
            // Si falla la consulta general, conserva el cierre de la modalidad y permite elegir otra.
            void loadAvailability().catch(() => {});
            return;
        }
        if (before?.open) {
            const changed = before.amount !== next.amount || before.paymentRequired !== next.paymentRequired
                || paymentChanged(before, next);
            if (before.rulesVersion !== next.rulesVersion || before.consentVersion !== next.consentVersion ||
                before.state !== next.state || changed) accepted = false;
            if (changed && receipt) {
                clearReceipt();
                paymentUpdated = next.paymentRequired;
            }
        }
        if (!next.paymentRequired) receiptFiles = undefined;
        const count = Math.min(next.requirements.maxCommitteePreferences, committees.size);
        const previous = draft?.preferences ?? preferences;
        const selected = previous.filter(choice => choice.committee);
        const remaining = selected.filter(choice => committees.has(choice.committee));
        let discarded = remaining.length < selected.length || remaining.length > count;
        // Mantener los espacios de una selección parcial mientras el catálogo lo permita.
        const choices = !discarded && previous.length <= count ? previous : remaining;
        preferences = Array.from({ length: count }, (_, index) => {
            const choice = choices[index];
            if (!choice?.committee) return { committee: "", ids: [] };
            const available = optionsFor(choice.committee);
            const limit = Math.min(delegationLimit(choice.committee), available.length);
            const ids = choice.ids.filter(id => available.some(option => option.id === id)).slice(0, limit);
            if (ids.length === choice.ids.filter(Boolean).length && choice.ids.length <= limit)
                return { committee: choice.committee, ids: choice.ids };
            discarded = true;
            return { committee: choice.committee, ids };
        });
        return discarded;
    }

    async function run(action: () => Promise<unknown>) {
        if (busy && availability) return;
        error = "";
        busy = true;
        try { await action(); } catch (failure) {
            const code = failure instanceof Error ? failure.message : "";
            error = messages[code] ?? "El servicio de registro no está disponible en este momento. Vuelve a intentarlo.";
            await tick();
            if (errorBox) focusField(errorBox);
        } finally { busy = false; }
    }

    onMount(() => { void run(loadAvailability); });

    async function go(next: number, edit = false) {
        editing = edit ? { people, official } : undefined;
        error = "";
        if (next !== 3) accepted = false;
        step = next;
        await tick();
        if (title) {
            title.querySelector<HTMLElement>('[aria-current="step"]')?.focus({ preventScroll: true });
            title.scrollIntoView({ block: "start" });
        }
    }

    function confirmMode(select: HTMLSelectElement, previous: number, message: string) {
        const filled = participants.slice(0, people).some(person => Object.values(person).some(value => value.trim()))
            || codes.slice(0, people).some(Boolean) || preferences.some(choice => choice.committee) || receipt;
        if (filled && !window.confirm(message)) {
            select.selectedIndex = previous;
            return false;
        }
        if (!status?.open) status = undefined;
        return true;
    }

    const duplicateMessage = "Cada participante debe usar un código distinto.";
    const codePattern = /^[A-Za-z0-9_\-]{16,128}$/;
    function resetCode(index: number) {
        if (duplicateCode) {
            codeInputs[1].setCustomValidity("");
            showFieldError(codeInputs[1], "");
        }
        verifiedCodes[index] = "";
        codeInputs[index].setCustomValidity("");
    }

    async function lookup(index: number) {
        const input = codeInputs[index];
        const code = codes[index];
        if (validating[index] || (code && verifiedCodes[index] === code)) return;
        input.setCustomValidity("");
        showFieldError(input, "");
        if (!codePattern.test(code)) {
            showFieldError(input, "Verifica el formato del código individual.");
            focusField(input);
            return;
        }
        validating[index] = true;
        const person = participants[index];
        const { firstName, lastName } = person;
        try {
            const result = await delegationRequest("code", {
                method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }),
            });
            if (codes[index] !== code || !input.isConnected) return;
            if (typeof result.firstName !== "string" || !result.firstName.trim() ||
                typeof result.lastName !== "string" || !result.lastName.trim()) throw new Error("unavailable");
            const previous = autofilledNames[index];
            const next = { code, firstName: result.firstName.trim(), lastName: result.lastName.trim() };
            if (person.firstName === firstName && (previous?.code !== code || firstName === previous.firstName))
                person.firstName = next.firstName;
            if (person.lastName === lastName && (previous?.code !== code || lastName === previous.lastName))
                person.lastName = next.lastName;
            autofilledNames[index] = next;
            delegationNames[index] = typeof result.delegationName === "string" ? result.delegationName.trim() : "";
            const moveFocus = document.activeElement === codeButtons[index] || document.activeElement === input;
            verifiedCodes[index] = code;
            if (duplicateCode) {
                codeInputs[1].setCustomValidity(duplicateMessage);
                showFieldError(codeInputs[1], duplicateMessage);
            }
            await tick();
            const first = document.getElementById("firstName" + index);
            const last = document.getElementById("lastName" + index);
            for (const field of [first, last]) {
                if (field instanceof HTMLInputElement && field.validity.valid) showFieldError(field, "");
            }
            if (moveFocus && first) focusField(duplicateCode ? codeInputs[1] : first);
        } catch (failure) {
            if (codes[index] !== code || !input.isConnected) return;
            const reason = failure instanceof Error ? failure.message : "";
            const message = reason === "invalid_codes" ? "El código no es válido o ya no está vigente."
                : messages[reason] ?? "No pudimos validar el código. Vuelve a intentarlo.";
            input.setCustomValidity(message);
            showFieldError(input, message);
            if (document.activeElement === codeButtons[index]) focusField(input);
        } finally {
            validating[index] = false;
        }
    }

    async function movePreference(index: number, target: number) {
        [preferences[index], preferences[target]] = [preferences[target], preferences[index]];
        await tick();
        const select = document.getElementById("committee-" + target);
        if (select) focusField(select);
    }

    async function validateClearedPreference(id: string) {
        await tick();
        const select = document.getElementById(id);
        if (select instanceof HTMLInputElement) showFieldError(select);
    }

    function setCommittee(index: number, committee: string) {
        for (let i = index; i < preferences.length; i++) {
            const choice = preferences[i];
            if (i !== index && choice.committee !== committee) continue;
            choice.committee = i === index ? committee : "";
            choice.ids = [];
            if (i !== index) void validateClearedPreference("committee-" + i);
        }
    }

    function setDelegation(index: number, rank: number, id: string) {
        const choice = preferences[index];
        const later = choice.ids.indexOf(id, rank + 1);
        choice.ids[rank] = id;
        if (later !== -1) {
            choice.ids[later] = "";
            void validateClearedPreference(`delegation-${index}-${later}`);
        }
    }

    function validPreferences() {
        return new Set(preferences.map(choice => choice.committee)).size === preferences.length &&
            preferences.every(choice => choice.committee && new Set(choice.ids).size === choice.ids.length &&
                choice.ids.filter(Boolean).length === Math.min(delegationLimit(choice.committee), optionsFor(choice.committee).length));
    }

    async function advance(event: SubmitEvent & { currentTarget: HTMLFormElement }) {
        event.preventDefault();
        if (step === 1 && official) {
            if (checkingCodes) return;
            if (duplicateCode) codeInputs[1].setCustomValidity(duplicateMessage);
            for (let i = 0; i < people; i++) {
                const input = codeInputs[i];
                if (!input.validationMessage && codes[i] !== verifiedCodes[i]) input.setCustomValidity("Valida el código antes de continuar.");
            }
        }
        if (!validateForm(event.currentTarget)) return;
        await run(async () => {
            if (step === 0 && !returnToReview) {
                if (await load()) reviewNotice = messages.preferences_removed;
                if (status?.open) await go(1);
                return;
            }
            if (step === 1) {
                if (!participants.slice(0, people).every(eligible)) throw new Error("ineligible");
                if (official && reviewNotice !== messages.preferences_removed) reviewNotice = "";
                if (!returnToReview) return go(2);
            }
            if (step < 3) {
                const discarded = await load();
                if (!status?.open) return;
                if (!participants.slice(0, people).every(eligible)) {
                    await go(1);
                    throw new Error("ineligible");
                }
                if (discarded || !validPreferences()) {
                    await go(2);
                    throw new Error(discarded ? "preferences_removed" : "preferences_changed");
                }
                reviewNotice = "";
                await go(3);
            } else {
                reviewNotice = "";
                await submit();
            }
        });
    }

    async function submit() {
        if (!status?.open || !validPreferences()) throw new Error("preferences_changed");
        if (paymentRequired && (!receipt || !status.amount)) throw new Error("receipt_required");
        if (paymentRequired && validateReceipt(receipt, status.requirements)) throw new Error("invalid_receipt");
        const { participants, codes, preferences } = snapshot()!;
        const body = new FormData();
        body.set("payload", JSON.stringify({
            edition: status.edition, paymentRevision: status.paymentRevision, participants, codes, preferences,
            startsOn: status.startsOn, waitlisted: waiting, amount: status.amount,
            rulesVersion: status.rulesVersion, consentVersion: status.consentVersion, consent: accepted
        }));
        if (paymentRequired && receipt) body.set("receipt", receipt);
        const response = await registration.submit(body, resetReview);
        if (!response) return;
        if (response.confirmation) {
            result = response.confirmation;
            await response.confirm();
            await tick();
            if (title) focusField(title);
            return;
        }
        const code = response.error;
        if (["review_changed", "preferences_changed", "closed", "ineligible"].includes(code)) {
            accepted = false;
            const discarded = await load().catch(async failure => {
                await go(code === "ineligible" ? 0 : 2);
                throw failure;
            });
            if (!status?.open) return;
            if (code === "ineligible" || !participants.slice(0, people).every(eligible)) {
                await go(1);
                throw new Error("ineligible");
            }
            if (discarded) {
                await go(2);
                throw new Error("preferences_removed");
            }
            reviewNotice = messages[code];
            await go(validPreferences() ? 3 : 2);
        } else if (code === "invalid_receipt") {
            clearReceipt();
        } else if (["invalid_codes", "invalid_field"].includes(code)) {
            if (code === "invalid_codes") verifiedCodes = ["", ""];
            await go(1);
        }
        throw new Error(code);
    }
</script>

{#snippet section(index: number)}
    <div class="review-heading">
        <h3>{steps[index]}</h3>
        <button class="edit" type="button" aria-label={"Editar " + steps[index]} onclick={() => go(index, true)}>Editar</button>
    </div>
{/snippet}

{#snippet summary(data: DelegationDraft)}
    <div class="review form-card">
        {@render section(0)}
        <p>{data.people === 1 ? "Individual" : "Codelegación"} / {data.official ? "Delegación oficial" : "Independiente"}</p>
        <hr />
        {@render section(1)}
        {#each data.participants as person, index (index)}
            <details>
                <summary>{fullName(person)}</summary>
                <dl class="grid">
                    {#each fields as [key, label, type] (key)}
                        <div class={{ wide: key === "specificNeeds" }}>
                            <dt>{label}</dt>
                            <dd>
                                {#if type === "date" && Number.isFinite(Date.parse(person[key]))}{birthDateFormat.format(new Date(person[key]))}
                                {:else if type === "tel"}{formatPhone(person[key])}
                                {:else}{person[key] || "Sin especificar"}{/if}
                            </dd>
                        </div>
                        {#if key === "level" && person.level === "Otro equivalente"}
                            <div><dt>Nombre del nivel educativo</dt><dd>{person.otherLevel}</dd></div>
                        {/if}
                    {/each}
                </dl>
            </details>
            {#if data.people === 1}<small>Enviaremos el acuse a {person.email}.</small>{/if}
        {/each}
        {#if data.preferences.length}
            <hr />
            {@render section(2)}
            <ol class="preferences" role="list">
                {#each data.preferences as choice, i (i)}
                    {const available = $derived(optionsFor(choice.committee))}
                    <li>
                        <strong><span class="emoji" aria-hidden="true">{committees.get(choice.committee)?.committeeEmoji}</span> {choice.committee}</strong>
                        <div class="ranked-delegations">
                            {#each choice.ids as id, j (j)}
                                {const option = $derived(available.find(item => item.id === id))}
                                <div><span class="emoji" aria-hidden="true">{option?.emoji}</span> {option?.name ?? id}</div>
                            {/each}
                        </div>
                    </li>
                {/each}
            </ol>
        {/if}
    </div>
{/snippet}

<RegistrationPage api={delegationApi} bind:this={registration} title="Registro de delegaciones" form="delegaciones" edition={availability?.open ? availability.edition : undefined}
    submitting={busy && step === 3} completed={!!result} unsaved={!!receipt || accepted} {snapshot} valid={validDraft} {restore} {resetForm}>
    {#if error}<p class="message problem" role="alert" tabindex="-1" bind:this={errorBox}>{error}</p>{/if}
    {#if result && status?.open}
        <h2 class="thanks" tabindex="-1" bind:this={title}>
            {#if result.waitlisted}<i class="fa-solid fa-clock" aria-hidden="true"></i>{/if}
            ¡Muchas gracias, {new Intl.ListFormat("es").format(names)}!
        </h2>
        {#if !result.waitlisted}<p>Recibimos tu solicitud de registro.</p>{/if}
        <RegistrationFolio edition={status.edition} {...result} />
        <p>Te invitamos a estar pendiente de tu correo. {#if people === 1}Enviaremos el acuse a <strong>{participants[0].email}</strong>.{/if}</p>
        {#if !result.waitlisted}<p>El Comité Organizador te comunicará la asignación una vez confirmada.</p>{/if}
        <a class="home" href="/">Volver al inicio</a>
    {:else if !availability}
        {#if busy}<p role="status"><i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Consultando el registro…</p>
        {:else}<button onclick={() => run(loadAvailability)}>Reintentar</button>{/if}
    {:else if !availability.open}
        <h2>{availability.state === "upcoming" ? "El registro de delegaciones abrirá próximamente" : "Registro de delegaciones cerrado"}</h2>
        <a href="/registro/">Volver a convocatorias</a>
    {:else}
        {#key step}
            <div class="progress-heading" tabindex="-1" bind:this={title}>
                <span class="step-count">Paso {step + 1} de {steps.length}</span>
                <ol class="registration-progress" aria-label={"Progreso del registro - " + steps[step]} role="list">
                    {#each steps as name, index (name)}
                        <li aria-current={index === step ? "step" : undefined} tabindex="-1">
                            {#if index < step}
                                <button type="button" disabled={busy} onclick={() => go(index)} aria-label={"Volver a " + name}>
                                    <span class="step-number" aria-hidden="true"><i class="fa-solid fa-check"></i></span>{name}
                                </button>
                            {:else}
                                <span class="step-number">{index + 1}</span>{name}
                            {/if}
                        </li>
                    {/each}
                </ol>
            </div>
            {#if status && !status.open}
                <p class="message" role="alert">{status.state === "upcoming" ? "Esta modalidad aún no abre." : "Esta modalidad está cerrada."} Puedes elegir otra modalidad.</p>
            {:else if reviewNotice && !error}<p class="message" role="status">{reviewNotice}</p>{/if}
            {#if waiting && step >= 2}
                <p class="message" role="status"><i class="fa-solid fa-clock" aria-hidden="true"></i> Actualmente no hay cupo para la modalidad seleccionada. Si se envía el formulario, la solicitud quedará en lista de espera.
                    {#if !paymentRequired}En esta etapa no se requiere pago ni comprobante.{/if}
                </p>
            {/if}
            <form novalidate {...fieldValidation} onsubmit={advance}>
                <p class="intro">Los campos con asterisco (*) son obligatorios.</p>
                <fieldset disabled={busy}>
                    {#if step === 0}
                        <div class="form-card stacked">
                            <label>Selecciona tu modalidad de participación
                                {#if people === 2}
                                    <small><strong>Nota:</strong> El registro de una codelegación solo deberá llenarse una vez con la información de las dos participantes.</small>
                                {/if}
                                <select required value={people} onchange={event => {
                                    const select = event.currentTarget;
                                    const message = people === 2
                                        ? "Solo se enviarán los datos de la primera persona. ¿Quieres cambiar a registro individual?"
                                        : "Deberás completar los datos de otra persona. ¿Quieres cambiar a codelegación?";
                                    if (confirmMode(select, people - 1, message)) people = select.selectedIndex + 1;
                                }}>
                                    <option value={1}>Delegación (individual)</option>
                                    <option value={2}>Codelegación (bina)</option>
                                </select>
                            </label>
                            <hr />
                            <div>
                                <p>Una delegación oficial es un grupo que representa a una agrupación y tiene a una persona que lo asesora, el cual recibe el nombre de Faculty Advisor.</p>
                                {#if official}
                                    <p><strong>Nota:</strong> Para inscribirte como parte de una delegación oficial, tu Faculty Advisor debe <a href="/registro/faculty/">registrar la delegación</a> y entregarte tu código individual.</p>
                                {/if}
                                <label>¿Perteneces a una delegación oficial?
                                    <select required value={official} onchange={event => {
                                        const select = event.currentTarget;
                                        if (confirmMode(select, Number(official), "Cambiar la modalidad modifica los requisitos de código y pago. ¿Quieres continuar?")) {
                                            official = select.selectedIndex === 1;
                                        }
                                    }}>
                                        <option value={false}>No</option><option value={true}>Sí</option>
                                    </select>
                                </label>
                            </div>
                        </div>
                    {:else if step === 1 && status?.open}
                        {#each participants.slice(0, people) as person, index (index)}
                            <details class="form-card participant" open>
                                <summary hidden={people === 1}>{fullName(person) || "Participante " + (index + 1)}</summary>
                                {#if official}
                                    <label>Código individual
                                        <small>Usa el código que te entregó tu Faculty Advisor. Cada participante necesita un código distinto de la misma delegación.</small>
                                        <input required data-code pattern={codePattern.source} minlength="16" maxlength="128" autocomplete="off"
                                            bind:this={codeInputs[index]} bind:value={codes[index]} readonly={validating[index]}
                                            oninput={() => resetCode(index)}
                                            onkeydown={event => {
                                                if (event.key === "Enter" && !event.isComposing) {
                                                    event.preventDefault();
                                                    void lookup(index);
                                                }
                                            }}
                                            onchange={event => {
                                                if (!event.currentTarget.validity.customError && codePattern.test(codes[index])) void lookup(index);
                                            }} />
                                    </label>
                                    {#if index === 1 && duplicateCode}
                                        <small>Revisa el código que te entregó tu Faculty Advisor.</small>
                                    {:else if verifiedCodes[index] && verifiedCodes[index] === codes[index]}
                                        <p class="verified" role="status">
                                            <i class="fa-solid fa-circle-check" aria-hidden="true"></i> Código validado.
                                            {#if delegationNames[index]}Delegación oficial: <strong>{delegationNames[index]}</strong>.{/if}
                                            <small>Si el nombre requiere una corrección, edítalo en los campos correspondientes.</small>
                                        </p>
                                    {:else}
                                        <button class="secondary" type="button" bind:this={codeButtons[index]}
                                            aria-disabled={validating[index]} aria-live="polite" onclick={() => lookup(index)}>
                                            {#if validating[index]}<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Validando código…
                                            {:else}Validar código{/if}
                                        </button>
                                    {/if}
                                    <hr />
                                {/if}
                                <div class="grid">
                                    {#each fields as [key, label, type, autocomplete] (key)}
                                        {#if key === "emergencyName" || key === "specificNeeds"}<hr />{/if}
                                        {#if type === "tel"}
                                            <RegistrationPhone id={key + index} {label} autocomplete={key === "phone" ? `section-person${index} tel` : `section-emergency${index} tel`}
                                                bind:value={person[key]} bind:country={phoneCountries[key + index]} />
                                        {:else}
                                            <label class={{ wide: type === "date" || type === "textarea" || type === "select" || key === "school" || key === "emergencyName" }}>{label}
                                                {#if key === "school"}<small>En caso de ser egresado, de donde te graduaste.</small>{/if}
                                                {#if type === "select"}
                                                    <small>Debes cursar la secundaria o un nivel educativo superior.</small>
                                                    <select bind:value={person[key]} required>
                                                        <option value="" disabled>Selecciona una opción</option>
                                                        {#each levels as option (option)}
                                                            <option value={option}>{option}</option>
                                                        {/each}
                                                    </select>
                                                {:else if type === "textarea"}
                                                    <small>Deja este campo en blanco si no corresponde.</small>
                                                    <textarea placeholder={placeholders[key]} bind:value={person[key]} maxlength={needsLimit}></textarea>
                                                    <small class="counter">{person[key].length} / {needsLimit} caracteres</small>
                                                {:else if type === "email"}
                                                    <input type="email" autocomplete={`section-person${index} email`} placeholder={placeholders[key]} bind:value={person[key]} maxlength="254" required />
                                                {:else if type === "date"}
                                                    <input type="date" autocomplete={people === 1 ? "bday" : "off"} bind:value={person[key]} min={birthDates.min} max={birthDates.max}
                                                        data-min-age={status.requirements.minAge} data-max-age={status.requirements.maxAge} required />
                                                {:else}
                                                    <input type="text" id={key + index} autocomplete={autocomplete ? `section-${key === "emergencyName" ? "emergency" : "person"}${index} ${autocomplete}` : "off"}
                                                        placeholder={placeholders[key]} bind:value={person[key]} pattern={".*\\S.*"} maxlength="1000" required />
                                                {/if}
                                            </label>
                                        {/if}
                                        {#if key === "level" && person.level === "Otro equivalente"}
                                            <label class="wide">Nombre del nivel educativo<input bind:value={person.otherLevel} pattern={".*\\S.*"} maxlength="1000" required /></label>
                                        {/if}
                                    {/each}
                                </div>
                            </details>
                        {/each}
                    {:else if step === 2}
                        {#if committees.size === 0}
                            <p>Actualmente no hay comités disponibles para la selección. El Comité Organizador revisará la solicitud manualmente.</p>
                        {:else}
                            <p><strong>Nota:</strong> Si ninguna de las opciones seleccionadas está disponible, queda a consideración del Modelo la asignación, alineada a las opciones que escogiste.</p>
                            {#each preferences as choice, index (choice)}
                                {const delegations = $derived(delegationOptions(optionsFor(choice.committee)))}
                                <fieldset class="form-card" aria-label={ordinal(index) + " opción de comité"}>
                                    <SearchSelect id={"committee-" + index}
                                        label={`Selecciona tu ${ordinal(index).toLowerCase()} opción de comité`}
                                        placeholder="Buscar comité o siglas…" options={committeeOptions} value={choice.committee}
                                        disabledValues={preferences.slice(0, index).map(other => other.committee)}
                                        onchange={committee => setCommittee(index, committee)} />
                                    {#if choice.committee}
                                        <div class="committee-actions">
                                            <CommitteeCarousel committee={choice.committee} />
                                            <div class="reorder">
                                                {#if index > 0}
                                                    <button type="button" class="secondary" aria-label={"Subir " + choice.committee} onclick={() => movePreference(index, index - 1)}>
                                                        <i class="fa-solid fa-arrow-up" aria-hidden="true"></i> Subir
                                                    </button>
                                                {/if}
                                                {#if index < preferences.length - 1}
                                                    <button type="button" class="secondary" aria-label={"Bajar " + choice.committee} onclick={() => movePreference(index, index + 1)}>
                                                        <i class="fa-solid fa-arrow-down" aria-hidden="true"></i> Bajar
                                                    </button>
                                                {/if}
                                            </div>
                                        </div>
                                        <hr />
                                    {/if}
                                    {#each delegations.slice(0, delegationLimit(choice.committee)) as optionAtRank, rank (optionAtRank.value)}
                                        <SearchSelect id={`delegation-${index}-${rank}`}
                                            label={choice.committee === "Corte IDH" ? "Rol" : ordinal(rank) + " opción de delegación"}
                                            placeholder={choice.committee === "Corte IDH" ? "Buscar rol…" : "Buscar delegación…"}
                                            options={delegations} value={choice.ids[rank] ?? ""}
                                            disabledValues={choice.ids.slice(0, rank)}
                                            onchange={id => setDelegation(index, rank, id)} />
                                    {/each}
                                </fieldset>
                            {/each}
                        {/if}
                    {:else if status?.open}
                        {@render summary(snapshot()!)}
                        {#if paymentRequired}
                            <div class="form-card">
                                {#if status.amount}
                                    <div class="amount"><span>Total de inscripción</span><strong>{money.format(status.amount / 100)} MXN</strong></div>
                                    {#if paymentUpdated && !receipt}
                                        <p class="message" role="status">Los datos de pago cambiaron. Verifica el importe y la cuenta de destino antes de volver a adjuntar tu comprobante.</p>
                                    {/if}
                                    {#key receiptRevision}
                                        <RegistrationReceipt requirements={status.requirements} instructions={status.instructions} clabe={status.clabe} bind:files={receiptFiles} />
                                    {/key}
                                {:else}
                                    <p>La tarifa aún no está disponible. Para más información, consulta a <a href={"mailto:" + siteConfig.contactos.finanzas}>Finanzas</a>.</p>
                                {/if}
                            </div>
                        {/if}
                        <RegistrationConsent bind:accepted rulesUrl={status.rulesUrl} />
                    {/if}
                    <div class="actions">
                        {#if step > 0}<button type="button" class="secondary" onclick={() => go(step - 1)}>Atrás</button>{/if}
                        <button type="submit" aria-busy={busy} disabled={checkingCodes || (step === 3 && (!status?.open || (paymentRequired && !status.amount)))}>
                            {#if step === 3 && busy}<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Enviando…
                            {:else}{step === 3 ? "Enviar inscripción" : returnToReview ? "Volver a la revisión" : "Continuar"}{/if}
                        </button>
                    </div>
                </fieldset>
            </form>
        {/key}
        {#if busy && step !== 3}<p role="status">Procesando…</p>{/if}
        <RegistrationPrivacy privacyUrl={status?.open ? status.privacyUrl : "/privacidad/"} />
    {/if}
</RegistrationPage>

<style>
    .participant summary { cursor: pointer; color: var(--brand-indigo); font-weight: 800; font-size: 1.1rem; padding-block: .5rem; }
    .participant:has(:global([aria-invalid="true"])) summary { color: #8c1b2b; }
    .participant[open] summary:not([hidden]) { margin-bottom: 1rem; border-bottom: 1px solid var(--form-line); }
    .verified { color: #196c42; font-weight: 650; }
    .committee-actions, .reorder { display: flex; gap: .5rem; flex-wrap: wrap; }
    .committee-actions { margin-top: .75rem; }
    .reorder { margin-left: auto; }
    .committee-actions :global(button.secondary) { padding: .4rem .8rem; font-size: .9rem; }
    .fa-clock { color: #a56300; }
    .step-count { display: none; }
    .counter { text-align: right; }
    .review p { margin: .75rem 0 0; font-weight: 650; }
    .review small { margin: .1rem 0 0; }
    .preferences { list-style: none; padding: 0; margin: 1rem 0 0; display: grid; gap: .85rem; }
    .preferences li {
        display: grid; grid-template-columns: auto minmax(8rem, 1fr) 3fr;
        column-gap: .8rem; counter-increment: preference;
    }
    .preferences li::before {
        content: counter(preference); color: var(--brand-indigo); background: var(--form-paper);
        width: 1.65rem; height: 1.65rem; border-radius: 50%; text-align: center;
        font-weight: 800; font-size: .85rem; line-height: 1.65rem;
    }
    .ranked-delegations { display: grid; gap: .25rem; color: var(--form-muted); }
    .ranked-delegations div { display: flex; gap: .55rem; }
    .registration-progress {
        list-style: none; margin: 0 0 1.75rem; padding: .3rem;
        display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: .25rem;
        border: 1px solid var(--form-line); border-radius: .75rem; background: var(--form-paper);
    }
    .registration-progress li, .registration-progress li button {
        display: flex; align-items: center; justify-content: center; gap: .5rem;
        min-height: 2.65rem; padding: .35rem .3rem; border-radius: .5rem;
        color: var(--form-muted); font-size: .8rem; font-weight: 700; line-height: 1.25;
    }
    .registration-progress li:has(button) { padding: 0; }
    .registration-progress li button {
        width: 100%; height: 100%; background: transparent; color: var(--brand-indigo);
    }
    .registration-progress button .step-number { background: var(--brand-indigo); color: white; }
    .registration-progress button:enabled:hover { background: white; }
    .registration-progress [aria-current="step"] { background: var(--brand-indigo); color: white; }
    .step-number {
        display: grid; place-items: center; flex: none; width: 1.5rem; height: 1.5rem;
        border-radius: 50%; background: #e9e6f2; color: var(--brand-indigo); font-size: .75rem;
    }
    [aria-current="step"] .step-number { background: var(--brand-yellow); }
    @media (max-width: 560px) {
        .committee-actions :global(button.secondary) { flex: 1 0 auto; padding-inline: .5rem; }
        .reorder:not(:empty) { flex-grow: 1; }
        .step-count { display: block; font-weight: 700; color: var(--brand-indigo); margin-bottom: .5rem; }
        .preferences li { grid-template-columns: auto 1fr; }
        .ranked-delegations { grid-column: 2; margin-top: .35rem; }
        .registration-progress { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .registration-progress li, .registration-progress li button { justify-content: start; padding-inline: .35rem; min-height: 44px; text-align: left; }
    }
</style>

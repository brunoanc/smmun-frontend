<script lang="ts" generics="Fields extends object">
    import { beforeNavigate } from "$app/navigation";
    import { navigating, page } from "$app/state";
    import { onMount, tick, type Snippet } from "svelte";
    import RegistrationFolio from "./RegistrationFolio.svelte";
    import TituloRegistro from "#lib/components/TituloRegistro.svelte";
    import {
        draftChanges, draftHours, draftPrefix, isCurrent, listDrafts, resolveDraft, saveDraft, temporaryReference, withDraftLock, writeDraft, type Draft
    } from "#lib/registration/drafts.ts";
    import { submitRegistration, submissionStatus, type Confirmation } from "#lib/registration/submission.ts";
    import { focusField } from "#lib/registration/fieldValidation.ts";
    import "#lib/styles/our-spark-tokens.css";
    import "#lib/styles/our-spark-typography.css";
    import "#lib/styles/registration-page.css";

    let { title, children, form, api, edition, submitting, completed, unsaved, snapshot, valid, restore, resetForm }: {
        title: string;
        children: Snippet;
        form: "delegaciones" | "faculty";
        api?: string;
        edition?: string;
        submitting: boolean;
        completed: boolean;
        unsaved: boolean;
        snapshot: () => Fields | undefined;
        valid: (draft: Fields) => boolean;
        restore: (draft: Fields) => void | Promise<void>;
        resetForm: () => void;
    } = $props();

    const prefix = $derived(draftPrefix + form + "/");
    const key = $derived(prefix + edition);
    const conflict = "El borrador caducó o se modificó en otra pestaña. Vuelve a cargar el formulario para continuar.";
    const noLock = "Este navegador no puede coordinar los cambios entre pestañas. El borrador compartido sigue guardado. Para eliminarlo, borra los datos de este sitio en tu navegador.";
    let loadedKey = $state("");
    let saved = $state.raw<Draft<Fields>>();
    let others = $state.raw<Draft<Fields>[]>([]);
    let pending = $state(false);
    let restoring = $state(false);
    let reloadRequired = $state(false);
    let failed = $state(false);
    let resumed = $state(false);
    let notice = $state("");
    let blocked = $state("");
    let checking = $state(false);
    const recovered = $state<Record<string, Confirmation>>({});
    const unseen: Draft<Fields>[] = [];
    const confirmed = $derived(completed || !!recovered[key]);
    let region: HTMLDivElement;
    let lastData = "";
    let saving = 0;
    let returnToForm: (() => void) | undefined;

    function listOthers() {
        others = listDrafts<Fields>(prefix).filter(draft => !edition || draft.name !== key);
    }

    function loadDraft() {
        loadedKey = key;
        returnToForm = undefined;
        blocked = notice = "";
        failed = resumed = reloadRequired = false;
        const drafts = listDrafts<Fields>(prefix);
        others = drafts.filter(item => !edition || item.name !== key);
        const draft = edition ? drafts.find(item => item.name === key) : undefined;
        saved = draft;
        pending = !!draft && !draft.submitted;
        lastData = JSON.stringify(draft?.data) ?? "";
        if (draft && !draft.submitted && (!draft.data || !valid(draft.data))) {
            notice = "No pudimos recuperar este borrador. Descártalo para iniciar una nueva solicitud.";
            reloadRequired = true;
        }
        if (draft) window.scrollTo({ top: 0, behavior: "instant" });
    }

    $effect(() => {
        if (loadedKey !== key) loadDraft();
    });

    onMount(() => {
        function refreshDraft(event: Event) {
            if (!(event instanceof CustomEvent)) return;
            const { name, storage, rejectedRevision } = event.detail;
            if (!name.startsWith(prefix)) return;
            if (name !== key) return listOthers();

            // Un envío iniciado antes de volver al formulario puede resolverse en esta pestaña.
            if (!saved?.submitted || saved.storage !== storage || submitting || confirmed || returnToForm) return;
            const rejected = rejectedRevision === saved.revision;
            loadDraft();

            // El autoguardado no debe recuperar los datos del envío anterior al descartar el borrador.
            if (pending || rejected || (saved && !saved.data)) resetForm();
            if (rejected) notice = "No se registró tu solicitud. Puedes iniciar una nueva.";
            else if (pending && !reloadRequired) notice = "No se registró tu solicitud. Retoma el borrador para revisarla.";
            else if (!saved && snapshot()) blocked = conflict;
        }

        draftChanges.addEventListener("change", refreshDraft);
        return () => draftChanges.removeEventListener("change", refreshDraft);
    });

    $effect(() => {
        if (saved?.submitted && !submitting && !confirmed && region) focusField(region);
    });

    function current() {
        try {
            if (!isCurrent(key, saved)) blocked = conflict;
        } catch {
            failed = true;
            if (saved) blocked = "No pudimos comprobar el borrador. Permite el almacenamiento en el navegador y vuelve a cargar el formulario.";
        }
        return !blocked;
    }

    function confirmationVisible() {
        // Durante la transición de salida, el formulario puede seguir montado en la ruta anterior.
        return document.visibilityState === "visible" && region?.isConnected && page.route.id === "/registro/" + form && !navigating.to;
    }

    async function checkDraft(event: Event) {
        if (event instanceof StorageEvent && event.key !== null && !event.key.startsWith(prefix)) return;

        if (unseen.length && confirmationVisible()) {
            for (const draft of unseen.splice(0)) {
                try { await resolveDraft(draft, "received"); }
                catch { notice = "No pudimos eliminar la referencia del envío. Borra los datos de este sitio en tu navegador."; }
            }
        }

        listOthers();
        if (edition && loadedKey === key && !confirmed) current();
    }

    $effect(() => {
        if (!edition || loadedKey !== key || pending || confirmed || blocked || saved?.submitted) return;
        const name = key;
        const serialized = JSON.stringify(snapshot()) ?? "";
        if (!saving && serialized === lastData) return;

        saving++;
        void withDraftLock(name, storage => {
            if (key !== name || confirmed || saved?.submitted || serialized === lastData || !current()) return;
            if (serialized) saved = saveDraft(storage, name, JSON.parse(serialized));
            else {
                writeDraft(storage, name, null);
                saved = undefined;
            }
            lastData = serialized;
            failed = false;
        }, saved?.storage).catch(error => {
            if (error.message === "lock_unavailable") blocked = noLock;
            else failed = true;
        }).finally(() => { saving--; });
    });

    async function confirmDraft(draft: Draft<Fields>) {
        await tick();
        const visible = confirmationVisible();
        if (!visible && draft.storage) unseen.push({ ...draft, data: undefined });
        await resolveDraft(draft, visible ? "received" : "unseen");
    }

    export async function submit(body: FormData, onRejected: () => void) {
        const name = key;
        const data = snapshot();
        if (!api || !data || !edition || pending || confirmed || saved?.submitted) return;
        notice = "";
        returnToForm = undefined;
        const attempt = await withDraftLock(name, storage => {
            if (name !== key || saved?.submitted || !current()) return;
            // Dos pestañas que envíen la misma revisión utilizarán la misma clave.
            const reference = saved?.revision ?? crypto.randomUUID();
            try {
                saved = saveDraft(storage, name, data, reference);
                failed = false;
            } catch {
                failed = true;
                if (saved) {
                    notice = "No se envió la solicitud. Libera espacio en el navegador e inténtalo de nuevo.";
                    return;
                }
                saved = temporaryReference(name, reference);
                returnToForm = onRejected;
            }
            return saved;
        }, saved?.storage).catch(error => {
            if (error.message !== "lock_unavailable") throw error;
            blocked = noLock;
        });
        if (!attempt) {
            focusField(region);
            return;
        }

        const result = await submitRegistration(api, attempt.revision, body, form === "faculty")
            .catch(() => ({ notice: "Se interrumpió el envío. Consulta el estado de tu solicitud antes de volver a enviarla." }));
        if (result.notice !== undefined) {
            notice = result.notice;
            return;
        }
        if (result.confirmation) {
            return { confirmation: result.confirmation, async confirm() {
                try {
                    await confirmDraft(attempt);
                    saved = undefined;
                } catch { failed = true; }
            } };
        }
        try {
            saved = await resolveDraft(attempt, "rejected");
            if (attempt.data && !saved) {
                blocked = "No se registró tu solicitud y el borrador ya no está disponible. Vuelve a cargar el formulario para empezar de nuevo.";
            } else if (current()) return result;
        } catch {
            blocked = "No se registró tu solicitud. Libera espacio en el navegador y vuelve a cargar el formulario.";
        }
    }

    async function checkStatus(draft: Draft<Fields>) {
        if (checking) return;
        const superseded = () => draft.name === key && draft.revision !== saved?.revision;
        checking = true;
        notice = "";
        try {
            const result = await submissionStatus(api, draft.revision, form === "faculty");
            if (superseded()) return;
            if (result.state === "pending") {
                notice = "Tu envío sigue en proceso. Espera un momento y vuelve a consultar.";
                return;
            }
            if (result.state === "received") {
                recovered[draft.name] = result;
                try { await confirmDraft(draft); }
                catch { notice = "Borra los datos de este sitio en tu navegador. No pudimos eliminar el borrador."; }
            } else {
                await resolveDraft(draft, "rejected");
                if (draft === saved && returnToForm) {
                    saved = undefined;
                    returnToForm();
                    returnToForm = undefined;
                    notice = "No se registró tu solicitud. Revisa los datos y vuelve a confirmarlos antes de enviar.";
                } else if (draft.name !== key) {
                    notice = "No se registró la solicitud de la edición " + draft.name.slice(prefix.length) + ".";
                } else if (!superseded()) {
                    blocked = "No se registró tu solicitud. Vuelve a cargar el formulario para revisar los datos y enviarla de nuevo.";
                }
            }
            listOthers();
        } catch (error) {
            if (superseded()) return;
            notice = error instanceof Error && error.message === "lock_unavailable" ? noLock
                : "No pudimos confirmar la recepción. Inténtalo más tarde o consulta con el Comité Organizador.";
        } finally {
            checking = false;
            await tick();
            if (region) focusField(region);
        }
    }

    async function resume() {
        if (!saved?.data || restoring) return;
        const resumeKey = key;
        restoring = true;
        try {
            if (!await withDraftLock(resumeKey, () => key === resumeKey && current(), saved.storage)) return;
            await restore(saved.data);
            if (key !== resumeKey || !current()) return;
            pending = false;
            resumed = true;
            notice = "";
            await tick();
            focusField(region);
        } catch (error) {
            if (error instanceof Error && error.message === "lock_unavailable") {
                notice = noLock;
                return;
            }
            reloadRequired = error instanceof Error && error.message === "phone_validation_unavailable";
            notice = reloadRequired
                ? "No pudimos cargar la validación de teléfonos. Recarga la página y retoma tu solicitud. Tu borrador sigue guardado."
                : "No pudimos retomar tu solicitud. Vuelve a intentarlo.";
        } finally {
            restoring = false;
            if (key !== resumeKey) {
                await tick();
                notice = edition ? "Cambió la edición del registro. Tu borrador sigue guardado en la edición anterior."
                    : "El registro ya no está disponible. Tu borrador sigue guardado.";
            }
        }
    }

    async function discard(draft: Draft<Fields>) {
        const message = draft.submitted
            ? "Se borrarán tus datos. Solo conservaremos la referencia para consultar el estado del envío. ¿Quieres continuar?"
            : "Se eliminarán los datos de esta solicitud. ¿Quieres descartar el borrador?";
        if (!window.confirm(message)) return;
        try {
            await withDraftLock(draft.name, storage => {
                // Al salir del campo, esta pestaña puede haber guardado una revisión antes de obtener el bloqueo.
                if (draft.name === key && !pending && !draft.submitted) {
                    if (!saved || saved.submitted) return;
                    draft = saved;
                }
                if (!isCurrent(draft.name, draft)) {
                    if (draft.name === key) blocked = conflict;
                    listOthers();
                    return;
                }
                if (draft.submitted) {
                    const reference = { ...draft, data: undefined };
                    writeDraft(storage, draft.name, reference);
                    if (draft.name === key) saved = reference;
                } else {
                    writeDraft(storage, draft.name, null);
                    if (draft.name === key) {
                        if (!pending) {
                            blocked = conflict;
                            window.location.reload();
                            return;
                        }
                        saved = undefined;
                        pending = reloadRequired = false;
                        lastData = notice = "";
                    }
                }
                listOthers();
            }, draft.storage);
        } catch (error) {
            notice = error instanceof Error && error.message === "lock_unavailable" ? noLock
                : "No pudimos eliminar el borrador. Vuelve a intentarlo o borra los datos de este sitio en tu navegador.";
        }
    }

    beforeNavigate(({ type, cancel }) => {
        if (type === "leave" && others.some(draft => draft.storage === "sessionStorage")) return cancel();
        if (confirmed || (blocked && !submitting)) return;
        if (type === "leave" && (saving || saved?.storage === "sessionStorage")) return cancel();
        if (!submitting && !checking) {
            if (pending || (saved?.submitted && saved.storage)) return;
            if (!saved?.submitted && !unsaved && !(failed && snapshot())) return;
        }
        const message = submitting || checking || saved?.submitted
            ? "Si sales ahora, tu solicitud podría registrarse sin que veas tu folio. ¿Quieres salir?"
            : failed ? "Si sales ahora, perderás los cambios sin guardar. ¿Quieres continuar?"
            : "Si sales, tendrás que confirmar tus datos y volver a adjuntar el comprobante si corresponde. ¿Quieres continuar?";
        if (type === "leave" || !window.confirm(message)) cancel();
    });
</script>

<svelte:window onstorage={checkDraft} onpageshow={checkDraft} />
<svelte:document onvisibilitychange={checkDraft} />

{#snippet lookup(draft: Draft<Fields>)}
    <div class="form-card">
        <h2>Envío pendiente de confirmación</h2>
        <p>Consulta si recibimos tu solicitud de la edición {draft.name.slice(prefix.length)}. No hagas otro pago.</p>
        {#if !api}<p role="alert">La consulta en línea no está disponible. Revisa tu correo o comunícate con el Comité Organizador.</p>{/if}
        {#if !draft.storage}<p role="alert">Mantén esta página abierta para poder recuperar tu folio.</p>
        {:else if draft.storage === "sessionStorage"}<p>La referencia del envío solo está disponible en esta pestaña. Mantenla abierta hasta recuperar tu folio.</p>{/if}
        <div class="actions">
            {#if draft.data}<button class="secondary" disabled={checking || submitting} onclick={() => discard(draft)}>Borrar datos</button>{/if}
            {#if api}<button disabled={checking || submitting} onclick={() => checkStatus(draft)}>{checking ? "Consultando…" : "Consultar estado"}</button>{/if}
        </div>
    </div>
{/snippet}

<div class="our-spark registration-page">
    <TituloRegistro compact text={title} tagline="" />
    <div id="registro" role="region" aria-label={title} tabindex="-1" class="registration-content" bind:this={region}>
        {#if notice}<p class={["message", { problem: pending }]} role={pending ? "alert" : "status"}>{notice}</p>{/if}
        {#each Object.entries(recovered) as [name, result] (name)}
            <h2>¡Muchas gracias! Recibimos tu solicitud de la edición {name.slice(prefix.length)}.</h2>
            <RegistrationFolio edition={name.slice(prefix.length)} {...result} faculty={form === "faculty"} />
        {/each}
        {#if recovered[key]}
            <a class="home" href="/">Volver al inicio</a>
        {:else if blocked && !completed}
            <div class="form-card">
                <p role="alert">{blocked}</p>
                <button onclick={() => window.location.reload()}>Volver a cargar</button>
            </div>
        {:else if saved?.submitted && !submitting && !completed}
            {@render lookup(saved)}
        {:else if pending && saved}
            <div class="form-card">
                <h2>Tienes una solicitud sin terminar</h2>
                {#if !reloadRequired}
                    <p>Tienes una inscripción en progreso, ¿deseas retomarla?</p>
                {/if}
                <div class="actions">
                    <button class="secondary" disabled={restoring} onclick={() => discard(saved!)}>Descartar borrador</button>
                    {#if reloadRequired}
                        <button onclick={() => window.location.reload()}>Volver a cargar</button>
                    {:else}
                        <button disabled={restoring} onclick={resume}>{restoring ? "Retomando…" : "Retomar solicitud"}</button>
                    {/if}
                </div>
            </div>
        {:else if !edition || loadedKey === key}
            {#if completed && failed && saved?.storage}
                <p class="message problem" role="alert">Recibimos tu solicitud, pero no pudimos eliminar el borrador. Borra los datos de este sitio en tu navegador.</p>
            {:else if edition && !completed}
                <div class="draft">
                    {#if failed}
                        <p class="message problem" role="alert">No pudimos guardar tu progreso. Mantén esta página abierta hasta terminar.</p>
                    {:else}
                        <small role="status">
                            <i class="fa-solid fa-floppy-disk" aria-hidden="true"></i>
                            {#if saved?.storage === "sessionStorage"}Borrador guardado solo en esta pestaña. Mantenla abierta para conservar tu progreso.
                            {:else if resumed && saved}Borrador recuperado. Los cambios se guardan en este navegador.
                            {:else if saved}Borrador guardado en este navegador.
                            {:else}Tu progreso se guardará automáticamente en este navegador.{/if}
                            El borrador caduca después de {draftHours} horas sin cambios.
                        </small>
                    {/if}
                    {#if saved}
                        <button class="edit" disabled={submitting} onclick={() => discard(saved!)}>Descartar borrador</button>
                    {/if}
                </div>
            {/if}
            {@render children()}
        {/if}
        {#each others as draft (draft.name + draft.storage)}
            {#if draft.submitted && !recovered[draft.name]}
                {@render lookup(draft)}
            {:else if !draft.submitted}
                <div class="draft previous">
                    <small>Hay un borrador de la edición {draft.name.slice(prefix.length)} en este navegador.</small>
                    <button class="edit" aria-label={edition ? "Descartar borrador de " + draft.name.slice(prefix.length) : undefined}
                        onclick={() => discard(draft)}>Descartar borrador</button>
                </div>
            {/if}
        {/each}
    </div>
</div>
<style>
    .previous { margin-top: 1.5rem; }
    .draft { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: .5rem; margin-bottom: 1rem; }
    .draft small { flex: 1 1 22rem; }
    .draft i { margin-right: .35rem; }
</style>

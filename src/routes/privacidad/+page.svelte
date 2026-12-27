<script lang="ts">
    import { draftHours } from "#lib/registration/drafts.ts";
    import type { PageData } from './$types';

    let { data }: { data: PageData } = $props();
    const privacidad = $derived(data.privacidad);
</script>

<svelte:head>
    <meta name="robots" content="noindex, nofollow, nosnippet, noimageindex" />
    <meta name="referrer" content="no-referrer" />
</svelte:head>

<section class="privacy">
    <header>
        <span class="eyebrow">SMMUN</span>
        <h1>Aviso de privacidad integral</h1>
        <p>Este aviso se aplica a los registros de SMMUN realizados en smmun.com.</p>
        <span class="updated">Versión del {new Intl.DateTimeFormat("es-MX", { dateStyle: "long", timeZone: "UTC" }).format(new Date(privacidad.version))}</span>
    </header>
    <article>
        <section data-nosnippet>
            <h2>Quién trata tus datos</h2>
            <p>{privacidad.responsable} es responsable del tratamiento de tus datos de registro y los utiliza para organizar el SMMUN y atender las solicitudes relacionadas con tu inscripción.</p>
            <p>Domicilio para oír y recibir notificaciones: {privacidad.domicilio}.</p>
            <p>Contacto: <a href={`mailto:${privacidad.correo}`}>{privacidad.correo}</a>.</p>
        </section>
        <section>
            <h2>Qué datos recoge el registro</h2>
            <ul>
                <li>Nombre, apellidos, fecha de nacimiento, correo electrónico, teléfono, escuela y nivel educativo.</li>
                <li>Los registros realizados con versiones anteriores del formulario pueden incluir una matrícula. El formulario actual ya no solicita ese dato.</li>
                <li>Nombre, parentesco y teléfono de tu contacto de emergencia.</li>
                <li>Modalidad de participación y, cuando corresponda, código individual de registro.</li>
                <li>En el registro de faculty, institución, nombre, cargo y datos de contacto de la persona asesora, así como los nombres y apellidos de los integrantes de la delegación.</li>
                <li>Preferencias de comités y delegaciones, folio y datos necesarios para identificar tu solicitud.</li>
                <li>Cuando corresponde pagar: importe y comprobante de pago, que puede incluir datos personales y financieros de quien realizó el pago. No adjuntes información ajena a la comprobación del pago.</li>
            </ul>
            <p>El campo de necesidades específicas es opcional. La información de salud que decidas proporcionar es un dato personal sensible y se utilizará para prever necesidades de atención y actuar ante emergencias relacionadas con el evento.</p>
            <p>Si proporcionas datos de tu contacto de emergencia, Faculty o de quien realizó el pago, informa a esa persona sobre este aviso y asegúrate de contar con autorización para compartirlos.</p>
        </section>
        <section>
            <h2>Para qué se utilizan</h2>
            <p>Para tramitar y confirmar tu inscripción, asignar comités y delegaciones, comunicar información del evento, verificar pagos, y contactar a la persona indicada ante una emergencia.</p>
            <p>La información de salud es voluntaria: puedes dejar el campo vacío y completar el registro.</p>
            <p>El registro no incluye una suscripción a publicidad. Durante el evento podrán realizarse fotografías y grabaciones con fines de documentación, difusión institucional y promoción del SMMUN. El uso de tu imagen y voz estará sujeto a las autorizaciones correspondientes.</p>
        </section>
        <section>
            <h2>Dónde se guardan y quién puede acceder</h2>
            <p>Usamos <a href="https://supabase.com/privacy" target="_blank" rel="noopener noreferrer">Supabase</a> para procesar las solicitudes y guardar los datos del registro, incluida la información de salud que decidas compartir. Los comprobantes de pago se guardan en un espacio privado de Supabase Storage y no se publican mediante enlaces de acceso abierto.</p>
            <p>El personal autorizado del Comité Organizador utiliza un panel alojado en <a href="https://vercel.com/legal/privacy-notice" target="_blank" rel="noopener noreferrer">Vercel</a>. El acceso debe limitarse a quienes necesiten gestionar inscripciones, asignaciones, pagos o emergencias.</p>
            <p>Usamos <a href="https://resend.com/legal/privacy-policy" target="_blank" rel="noopener noreferrer">Resend</a> para enviar acuses, asignaciones y códigos de registro. Este servicio procesa la dirección de correo de destino y el contenido de cada mensaje.</p>
            <p>Estos proveedores pueden procesar datos fuera de México. Los enlaces anteriores llevan a sus avisos de privacidad.</p>
        </section>
        <section>
            <h2>Conservación</h2>
            <p>Los datos se conservarán durante el tiempo necesario para gestionar el evento, atender aclaraciones y cumplir las obligaciones aplicables. Una vez cumplidas esas finalidades, se eliminarán o bloquearán cuando corresponda. La información de salud se conservará únicamente durante el periodo mínimo necesario para las finalidades de atención previstas en este aviso.</p>
        </section>
        <section>
            <h2>Tus derechos y cómo ejercerlos</h2>
            <p>Puedes solicitar acceso a tus datos, su rectificación, cancelación u oposición al tratamiento (derechos ARCO), así como revocar tu consentimiento o limitar su uso o divulgación.</p>
            <p>Escribe a <a href={`mailto:${privacidad.correo}`}>{privacidad.correo}</a> con el asunto “Privacidad”, tu nombre, un medio para responderte, tu folio si lo tienes y una descripción clara de tu solicitud. Para rectificaciones, indica el dato a corregir. La organización podrá solicitar la información necesaria para acreditar tu identidad o representación por un medio adecuado; evita enviar documentos sensibles que no se te hayan solicitado.</p>
            <p>Las solicitudes se atenderán en los plazos aplicables. La cancelación o revocación puede impedir continuar gestionando tu inscripción cuando los datos sean necesarios para ello, y no tiene efectos retroactivos.</p>
        </section>
        <section>
            <h2>Participantes menores de edad</h2>
            <p>Si eres menor de edad, revisa este aviso con tu madre, padre o representante legal. El tratamiento de tus datos y la participación en el evento requieren la intervención y las autorizaciones que correspondan de tu representante legal.</p>
        </section>
        <section>
            <h2>Almacenamiento en tu navegador y servicios externos</h2>
            <p>Si tu navegador lo permite, guardamos automáticamente un borrador en el almacenamiento local de este navegador. Incluye los datos que ingreses, como tus preferencias, códigos individuales, necesidades específicas o la lista de integrantes.</p>
            <p>Puedes retomar o descartar el borrador desde otra pestaña del mismo navegador y perfil. Si el navegador no permite coordinar los cambios entre pestañas, guardamos el progreso solo en la sesión de la pestaña actual. En ese caso, mantén la pestaña abierta para conservarlo.</p>
            <p>No guardamos el archivo del comprobante ni la aceptación del reglamento. Al retomar tu solicitud, tendrás que confirmar tus datos y, cuando corresponda, volver a validar los códigos y adjuntar el comprobante.</p>
            <p>Al enviar tu solicitud, guardamos junto al borrador una referencia para consultar el estado del envío y recuperar el folio. Si no podemos guardar el borrador, intentamos conservar solo la referencia en la sesión de esta pestaña.</p>
            <p>Mientras el envío esté pendiente, el borrador y la referencia pueden permanecer en el almacenamiento local aunque recargues la página, cierres la pestaña o salgas del navegador. Puedes usar «Borrar datos» para eliminar el borrador y conservar solo la referencia.</p>
            <p>Cuando tu navegador recibe la confirmación, eliminamos el borrador y conservamos solo la referencia hasta mostrarte el folio. Si la solicitud se rechaza, eliminamos la referencia y puedes corregir el borrador si aún está guardado.</p>
            <p>El borrador caduca después de {draftHours} horas sin cambios. Al enviar la solicitud, comienza un plazo de {draftHours} horas para el borrador y la referencia. Consultar el estado no prolonga ese plazo. Si no podemos eliminar los datos vencidos de inmediato, los eliminamos en la próxima visita en que el navegador lo permita.</p>
            <p>Si compartes el equipo, descarta el borrador o usa «Borrar datos» antes de salir. Otras personas con acceso al mismo perfil del navegador podrán consultar el folio mientras se conserve la referencia.</p>
            <p>La página principal muestra contenido de Instagram mediante Behold. Al cargar contenido o servicios externos, sus proveedores pueden recibir información técnica, como tu dirección IP y datos del navegador. Sus prácticas se describen en sus propios avisos de privacidad.</p>
        </section>
        <section>
            <h2>Cambios a este aviso</h2>
            <p>Las actualizaciones se publicarán en esta página con su nueva fecha o versión. Si se propone un uso que requiera un consentimiento adicional, se solicitará antes de realizarlo.</p>
        </section>
        <a class="back" href="/registro/">Volver al registro →</a>
    </article>
</section>

<style>
    .privacy { padding: clamp(3rem, 6vw, 6rem) 6vw; color: var(--navy); background: #faf8ff; }
    header, article { width: min(100%, 52rem); margin-inline: auto; }
    .eyebrow { color: #a82b76; font-size: .78rem; font-weight: 800; letter-spacing: .15em; text-transform: uppercase; }
    h1 { margin: 1rem 0; font-family: 'Binate', 'Raleway', sans-serif; font-size: clamp(2.6rem, 7vw, 5rem); line-height: 1.05; overflow-wrap: anywhere; }
    header p { font-size: 1.1rem; line-height: 1.7; }
    .updated { display: block; font-size: .85rem; margin: 1.5rem 0 2rem; }
    article { padding: clamp(1.2rem, 4vw, 3rem); border-radius: 1.5rem; background: white; box-sizing: border-box; }
    article section + section { margin-top: 2rem; }
    h2 { font-size: 1.35rem; line-height: 1.35; }
    p, li { line-height: 1.75; overflow-wrap: anywhere; }
    ul { padding-left: 1.3rem; } li + li { margin-top: .5rem; }
    a { color: #86235f; text-decoration: underline; text-underline-offset: .2em; }
    a:focus-visible { outline: 3px solid var(--navy); outline-offset: 4px; }
    .back { display: inline-block; margin-top: 2rem; font-weight: 800; }
</style>

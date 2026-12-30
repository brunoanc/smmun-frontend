<script lang="ts">
    import { page } from "$app/state";
    import TituloRegistro from "#lib/components/TituloRegistro.svelte";
    import { siteConfig } from "#lib/data/site.ts";
    import { registrationFees } from "#lib/registration/faculty.ts";
    import { money } from "#lib/registration/status.ts";
    import "#lib/styles/our-spark-tokens.css";
    import "#lib/styles/our-spark-typography.css";
    import "#lib/styles/registration-page.css";

    const fromRegistration = $derived(page.url.hash === "#desde-registro");
    let showFees = $state(false);
    function fee(amount: number | null | undefined, mode: "individual" | "pair" | "official") {
        if (amount == null || !Number.isSafeInteger(amount) || amount < 0 || (mode === "official" && amount === 0)) return "Consulte la cuota con Finanzas.";
        if (mode === "pair" && amount % 2 !== 0) return money.format(amount / 100) + " MXN por pareja";
        const people = mode === "pair" ? 2 : 1;
        return money.format(amount / 100 / people) + " MXN" + (mode === "individual" ? "" : " por persona");
    }
</script>

<div class="our-spark registration-page">
    <TituloRegistro compact text="Reglamento de faculty" tagline="" />
    <article class="registration-content">
        <p>Se recuerda que cada Faculty Advisor es responsable de los términos estipulados en el presente documento, el cual debe ser de conocimiento por todas aquellas personas responsables del cargo que se encuentren registradas en el Modelo de Naciones Unidas del Sureste Mexicano (SMMUN), así como de las instituciones que representan.</p>
        <p>Nuestro objetivo es <strong>trabajar de la mano</strong> para hacer cumplir las reglas y regulaciones del evento, y en caso de su violación por parte de las delegaciones, el SMMUN se encargará de estipular las sanciones e informárselas a los responsables académicos correspondientes. Por lo tanto, las personas Faculty son responsables de supervisar a sus delegaciones en todo momento y de asegurarse de que sigan las reglas del modelo, incluidas, entre otras, las descritas en los puntos siguientes.</p>
        <p>Para garantizar el correcto decoro y la seguridad durante el Modelo, cada persona asesora debe tener en cuenta las siguientes responsabilidades.</p>
        <ul>
            <li>Todas las personas Faculty Advisor deben tener un número de celular en funcionamiento registrado en el SMMUN durante el Modelo.</li>
            <li>Las personas Faculty Advisor deben asegurarse de estar accesibles por teléfono en todo momento durante la conferencia, para casos como el informe por mal comportamiento de las delegaciones o para localizarles en casos de emergencia.</li>
            <li>También, alentamos a observar el trabajo dentro de los comités y explorar la sede principal. Nuestra habilidad para manejar el mal comportamiento y garantizar el correcto decoro durante el evento depende de nuestra capacidad para comunicarnos y trabajar asertivamente con ustedes como Faculty Advisors.</li>
        </ul>

        <details bind:open={showFees}>
            <summary><h2>1. Tarifas de inscripción</h2></summary>
            <p>La cuota de recuperación depende de la modalidad de participación.</p>
            {#if showFees}
                {#await registrationFees().catch(() => undefined)}
                    <p role="status">Consultando tarifas…</p>
                {:then fees}
                    <ul class="fees">
                        <li><strong>Delegación individual</strong> {fee(fees?.individual, "individual")}</li>
                        <li><strong>Codelegación en binas</strong> {fee(fees?.codelegation, "pair")}</li>
                        <li><strong>Delegación oficial{#if fees}{" "}(mínimo {fees.minRosterSize} {fees.minRosterSize === 1 ? "persona" : "personas"}){/if}</strong> {fee(fees?.officialPerPerson, "official")}</li>
                    </ul>
                {/await}
            {/if}
            <p>La cuota incluye el seguimiento de la Secretaría de Vinculación antes y durante el Modelo, el acceso a la inauguración, las sesiones y la clausura, los coffee breaks, el kit de participación (libreta, pluma, vaso, etc.) y más sorpresas.</p>
            <p class="message"><strong>Importante.</strong> Cada integrante deberá completar su inscripción en el <a href="/registro/delegaciones/">formulario de delegaciones</a> con el código individual que le entregue su Faculty Advisor tras la confirmación de la delegación oficial. Cada participante necesita un código distinto, incluso en codelegación.</p>
            <p>El SMMUN cotejará los pagos con la información proporcionada por el Faculty Advisor y su delegación. Si existe alguna discrepancia, el Equipo SM se pondrá en contacto con usted.</p>
            <p>El Modelo de Naciones Unidas del Sureste Mexicano se exime de cualquier responsabilidad relacionada con el uso indebido de la cuota de recuperación para fines ajenos al Modelo. Solo se hace responsable una vez que el monto total haya sido depositado y confirmado por las autoridades pertinentes.</p>
            <p>Una vez que se haya completado el formulario de inscripción de la Delegación, se le enviará un correo electrónico de confirmación a la persona Faculty.</p>
            <p>Cualquier duda, comunicarse con <a href={`mailto:${siteConfig.contactos.finanzas}`}>{siteConfig.contactos.finanzas}</a>.</p>
        </details>

        <details>
            <summary><h2>2. Política de equidad</h2></summary>
            <p>La organización de {siteConfig.edicion} “{siteConfig.lema}” está comprometida con la promoción de la equidad y la inclusión en el MUN. Nuestro objetivo es alentar a personas de diversos orígenes y experiencias variadas a reunirse y participar en debates claves sobre temas críticos. El SMMUN prohíbe estrictamente cualquier forma de discriminación o prejuicio basado en sexo, género, identidad de género, orientación sexual, discapacidad, edad, religión, etnia, raza, estatus socioeconómico o cualquier otro factor que pueda obstaculizar nuestro compromiso con la equidad.</p>
            <p>En consecuencia, cualquier incidente que involucre violencia sexual, acoso, intimidación o discriminación relacionada con cualquiera de los factores antes mencionados será objeto de las medidas disciplinarias correspondientes. Estas medidas pueden incluir la descalificación automática, la posible expulsión del evento o el externar la situación a las autoridades internas y externas pertinentes, según la gravedad de la infracción.</p>
            <p>Al registrar su delegación para el SMMUN, usted reconoce y acepta cumplir con los procedimientos de equidad establecidos y el Protocolo de las Delegaciones del comité asignado.</p>
            <p>Si tiene alguna pregunta o inquietud con respecto a la declaración anterior, no dude en comunicarse con <a href={`mailto:${siteConfig.contactos.vinculacion}`}>{siteConfig.contactos.vinculacion}</a>.</p>
        </details>

        <details>
            <summary><h2>3. Consentimiento de uso de imagen y derechos de publicación</h2></summary>
            <p>Al inscribirse en {siteConfig.edicion}, usted y/o su delegación oficial (en adelante, "la Delegación Participante") otorgan su consentimiento expreso para que el equipo de comunicación del SMMUN capture y utilice imágenes y videos del evento, incluyendo pero sin limitarse a fotografías y grabaciones de video que puedan incluir al participante.</p>
            <p>La Delegación Participante reconoce y acepta que dichas imágenes y videos pueden ser utilizados por el SMMUN en sus sitios web, materiales promocionales y otros medios de comunicación, con fines de divulgación y promoción del evento.</p>
            <p>Al aceptar este consentimiento, la Delegación Participante asume los siguientes compromisos.</p>
            <ol>
                <li>Reconoce haber leído y entendido la política de uso de imagen y derechos de publicación del SMMUN.</li>
                <li>Otorga su consentimiento expreso para el uso de su imagen y voz en los términos descritos anteriormente.</li>
                <li>Renuncia a cualquier reclamación o derecho que pueda tener respecto al uso de su imagen y voz por parte del SMMUN.</li>
            </ol>
            <p>Si tiene alguna pregunta o inquietud, por favor comuníquese con <a href={`mailto:${siteConfig.contactos.reglamento}`}>{siteConfig.contactos.reglamento}</a>.</p>
        </details>

        <details>
            <summary><h2>4. Facultades y condiciones académicas</h2></summary>
            <h3>Sobre sus facultades académicas</h3>
            <ol type="I">
                <li><strong>Asesoría académica.</strong> Guiar a sus delegaciones en la comprensión de los temas a discutir, profundizar en el contexto internacional y reforzar la metodología de resolución de conflictos, investigación y argumentación.</li>
                <li><strong>Comunicación de necesidades y peticiones.</strong> Para cualquier petición, requerimiento o necesidad de sus delegaciones, el Faculty Advisor deberá comunicarlo siempre con la Secretaría Académica, Secretaría General, Secretaría de Finanzas, Secretaría de Vinculación o alguna otra persona del Comité Organizador, dependiendo de la situación o naturaleza del asunto.</li>
                <li><strong>Desarrollo de habilidades de debate.</strong> Pueden aconsejar a sus delegaciones en técnicas de debate, negociación, manejo del tiempo y oratoria con el fin de ayudarles a expresarse con claridad y precisión, siempre y cuando se haga fuera de los salones de capacitaciones o salas de las sesiones.</li>
                <li>
                    <p><strong>Soporte en preparación de documentos.</strong> Antes del evento, podrán revisar papeles de posición, discursos, participaciones y propuestas de solución a mencionar dentro del debate, sugiriendo mejoras o correcciones en la redacción y contenido a sus delegaciones.</p>
                    <p>Sin embargo, queda estrictamente prohibido revisar, redactar, sugerir mejoras, suprimir contenido o hacer comentarios de las Hojas de Trabajo y/o Documentos Resolutivos (Resoluciones, Informes, Comunicados, Policy Brief, Pacto para el futuro y Directivas) que se realizan dentro de cada comité por todas las delegaciones participantes. Las únicas autoridades facultadas para realizar dichas acciones son las personas de la Mesa Directiva y la Secretaría Académica y Secretaría General del SMMUN.</p>
                </li>
                <li><strong>Motivación y apoyo emocional.</strong> Pueden proporcionar motivación, recordando a sus delegaciones la importancia de su participación y alentándoles a dar lo mejor de sí, siempre y cuando se haga fuera de los salones de capacitaciones o salas de las sesiones.</li>
                <li>
                    <p><strong>Apoyo técnico fuera del debate.</strong> Pueden resolver dudas y brindar retroalimentación a sus delegaciones fuera de las capacitaciones y/o sesiones, fortaleciendo sus habilidades sin intervenir directamente en el desarrollo del debate.</p>
                    <p>El tiempo de coffee break cuenta como un receso de las sesiones para poder realizar retroalimentaciones a sus delegaciones, sin embargo, el Faculty Advisor deberá mantener discreción y mucho respeto al momento de comunicarse con sus delegaciones participantes.</p>
                </li>
                <li><strong>Asesoría en protocolos.</strong> Ayudan a sus delegaciones a comprender y prepararse para las reglas de procedimiento, mociones y el flujo general del debate en el modelo. De igual forma, cualquier Faculty Advisor podrá acercarse a la Secretaría Académica del SMMUN para resolver dudas o comentarios respecto al protocolo y/o funcionamiento interno de cada comité.</li>
                <li><strong>Mantener el respeto.</strong> Independientemente de cualquier situación, el Faculty Advisor deberá mantener respeto hacia cualquier persona integrante del SMMUN, incluyendo delegaciones que no integran su Delegación Oficial, todas las Mesas Directivas, las personas del Comité Organizador, los demás Faculty Advisors y el personal académico, administrativo y manual de las instalaciones donde se llevará a cabo el SMMUN.</li>
                <li><strong>Apertura al diálogo.</strong> La Secretaría General y Secretaría Académica siempre estarán dispuestas a escuchar recomendaciones, sugerencias y comentarios sobre cualquier situación, por lo que se le exhorta al Faculty Advisor de tener la confianza de acercarse siempre que lo desee a externar sus dudas y comentarios.</li>
            </ol>
            <h3>Sobre sus limitaciones académicas dentro del SMMUN</h3>
            <p><em>Estas limitaciones solo se aplican dentro de los horarios e instalaciones donde se llevará a cabo el SMMUN. Cada Faculty Advisor tiene libertad académica de acuerdo con los lineamientos de la escuela u organización de la que forma parte.</em></p>
            <ol type="I">
                <li><strong>Intervenir directamente en el Debate.</strong> No pueden participar en las capacitaciones y/o sesiones de debate, ya sea haciendo preguntas, brindando argumentos o representando a sus delegaciones durante las capacitaciones y/o sesiones.</li>
                <li>
                    <p><strong>Hablar con las Mesas Directivas.</strong> Para asuntos académicos, protocolarios o logísticos, queda estrictamente prohibido realizar cualquier petición, requerimiento o necesidad de sus delegaciones de forma oral o escrita en cualquier medio con alguna persona integrante de las Mesas Directivas, ya sea fuera o dentro de la inauguración, capacitaciones y/o sesiones de debate. En caso de ser necesario, el Faculty Advisor deberá de comunicarse primero con la Secretaría Académica o Secretaría General y estas serán las encargadas de transmitir el mensaje con la Mesa Directiva correspondiente.</p>
                    <p>Cualquier corrección o sugerencia sobre el protocolo debe ser canalizada únicamente a la Secretaría Académica, evitando interacciones directas con la Mesa Directiva.</p>
                </li>
                <li><strong>Influenciar las decisiones de la Mesa Directiva.</strong> No tienen autoridad para intervenir en las decisiones de ninguna de las personas integrantes de la Mesa Directiva (Presidencia, Moderación, Oficialía de Conferencias y Oficialías de Sala) ni para opinar sobre el desempeño o decisiones tomadas en el comité por parte de estas. Para solicitar una aclaración sobre una decisión de la Mesa Directiva, el Faculty Advisor deberá acercarse a la Secretaría Académica.</li>
                <li>
                    <p><strong>Incentivar a realizar acciones de nepotismo a alguna persona que conoce y que integra alguna Mesa Directiva.</strong> Queda estrictamente prohibido hablar de forma oral, escrita o por cualquier otro medio de comunicación sobre asuntos de darle preferencia o ventaja a alguna delegación, dar la palabra de forma más recurrente, tomar en cuenta para premiaciones o realizar algún otro apoyo más personalizado a alguna delegación para crear ventaja con alguna persona integrante de una Mesa Directiva que conozca el Faculty Advisor por medio de alguna relación personal, profesional o académica.</p>
                    <p>Se pide de manera puntual que el Faculty Advisor se abstenga de realizar estas acciones en todo momento, ya sea fuera o dentro de las instalaciones y horarios del Modelo, incluyendo los eventos previos, inauguración, capacitaciones o sesiones de debate.</p>
                </li>
                <li>
                    <p><strong>Realizar o participar directamente en la redacción de Documentos, Papeles de Posición, Discursos, Hojas de Trabajo o Documentos Resolutivos de cualquier comité de la edición.</strong> No deben escribir ni proponer en nombre de sus delegaciones ideas para la redacción de los documentos antes mencionados. Cada documento debe ser elaborado y creado exclusivamente por todas las delegaciones del comité.</p>
                    <p>Se solicita encarecidamente que el Faculty Advisor se abstenga de realizar estas acciones en todo momento, ya sea fuera o dentro de las instalaciones y horarios del Modelo.</p>
                </li>
                <li><strong>Sancionar o regañar públicamente a sus delegaciones.</strong> La persona Faculty Advisor debe limitarse a la asesoría, evitando reprimendas públicas durante capacitaciones, sesiones y coffee breaks, especialmente en presencia de otras delegaciones o Mesas Directivas o persona participante del SMMUN.</li>
                <li><strong>Acceso a reuniones internas de la Mesa Directiva o Comité.</strong> No tienen permitido estar en reuniones cerradas de la Mesa Directiva, ni participar en discusiones internas sobre la evaluación de delegaciones.</li>
                <li><strong>Limitaciones adicionales.</strong> Cualquier limitación que se establezca con posterioridad a este Reglamento será notificada previamente al Faculty Advisor.</li>
            </ol>
            <h3>Sobre los accesos y salidas a las salas durante las capacitaciones y simulaciones</h3>
            <ol type="I">
                <li><strong>Acceso a los salones.</strong> Los Faculty Advisors podrán ingresar de forma respetuosa y silenciosa a los salones donde se estén realizando capacitaciones y/o simulaciones, con el fin de poder observar a sus delegaciones y darles una retroalimentación al finalizar. Sin embargo, no se encuentra en orden acercarse o comunicarse de forma oral o escrita con sus delegaciones durante la capacitación o simulación, ni interrumpir el flujo de esta.</li>
                <li><strong>Acceso a simulaciones de las capacitaciones.</strong> Durante las simulaciones de capacitaciones de todos los comités, los Faculty Advisors podrán ingresar y permanecer dentro del salón en todo momento durante cualquier procedimiento protocolario, manteniendo silencio y respeto, sin importar si se están llevando a cabo caucus moderados, caucus inmoderados, procesos de votación o espera de aprobación del documento resolutivo. Esto con el fin de que puedan observar el desempeño completo de sus delegaciones y brindarles una retroalimentación posteriormente.</li>
                <li><strong>Lineamientos adicionales.</strong> Cualquier lineamiento que se establezca con posterioridad a este Reglamento será notificado previamente al Faculty Advisor.</li>
            </ol>
            <h3>Sobre los accesos y salidas a las salas durante las sesiones de debate</h3>
            <ol type="I">
                <li><strong>Reconocimiento de la entrada.</strong> Ningún Faculty Advisor, sin distinción alguna, será reconocido públicamente a foro abierto por la Mesa Directiva correspondiente al momento de su ingreso a la sala, en ningún momento durante el desarrollo del comité.</li>
                <li><strong>Entrada en caucus moderado.</strong> Durante los caucus moderados, los Faculty Advisors tienen la facultad de entrar y salir de la sala, siempre y cuando lo hagan en silencio, para evitar interrumpir la dinámica del debate y el flujo del comité.</li>
                <li>
                    <p><strong>Prohibición de ingreso a sesiones de caucus inmoderado.</strong> Los Faculty Advisors no pueden ingresar a los caucus inmoderados, salvo en caso de emergencia o cuando cuenten con autorización previa por parte de la Secretaría Académica o la Secretaría General.</p>
                    <p>Sin embargo, si el Faculty Advisor se encuentra dentro de la sesión cuando inicie el caucus inmoderado, podrá permanecer dentro y salir hasta que dicho caucus inmoderado termine.</p>
                </li>
                <li><strong>Prohibición de ingreso a sesiones durante la votación y adopción de Resoluciones, Informes, Comunicados, Policy Brief, Pacto para el futuro y Directivas.</strong> Los Faculty Advisors no pueden ingresar a la sala o permanecer dentro de esta, durante el proceso de votación de los documentos antes mencionados. Para esta situación, no se encuentra en orden realizar una solicitud previa para poder ingresar a las autoridades correspondientes.</li>
                <li>
                    <p><strong>Proceso de espera durante la revisión del Documento Resolutivo.</strong> Durante el proceso en el que la Presidencia se retira de la sala para llevar el documento resolutivo a la aprobación de la Secretaría General y la Secretaría Académica, queda estrictamente prohibido el ingreso o la permanencia en la sala, por cualquier motivo o circunstancia.</p>
                    <p>Una vez que la Presidencia haya regresado a la sala y haya ingresado previamente para anunciar el resultado de la aprobación, el Faculty Advisor podrá ingresar a la sala en silencio.</p>
                    <p>En caso de que el Documento Resolutivo requiera adecuaciones, el Faculty Advisor podrá permanecer dentro de la sala mientras se llevan a cabo dichas correcciones. No obstante, deberá retirarse una vez la Presidencia salga de la sala para la segunda revisión repitiendo el proceso anteriormente establecido.</p>
                </li>
                <li><strong>Supervisión del estatus en caucus inmoderados, procesos de votación y espera de aprobación del documento resolutivo.</strong> En las sesiones de caucus inmoderados, procesos de votaciones y espera de aprobación del documento resolutivo, la Mesa Directiva colocará un letrero en la puerta de la sala indicando el estatus del debate. Este letrero permite a los Faculty Advisors identificar cuándo se encuentra la sesión en caucus inmoderado, en votaciones o en espera de aprobación, para respetar los momentos en los que no se permite su ingreso y estar informados de la evolución del debate.</li>
                <li><strong>Lineamientos adicionales.</strong> Cualquier lineamiento que se establezca con posterioridad a este Reglamento será notificado previamente al Faculty Advisor.</li>
            </ol>
        </details>

        {#if fromRegistration}
            <button type="button" class="home" onclick={() => window.close()}>Cerrar esta pestaña</button>
            <small>Si ya tienes el formulario abierto, vuelve a esa pestaña para conservar tus datos y tu comprobante.</small>
        {/if}
        <a class={{ home: !fromRegistration }} href="/registro/faculty/">Ir al registro de faculty</a>
    </article>
</div>

<style>
    article { line-height: 1.7; }
    article > p:first-child { margin-top: 0; }
    ul, ol { padding-left: 1.6rem; }
    li + li { margin-top: .75rem; }
    li::marker { color: var(--brand-blue); font-weight: 700; }
    details {
        padding-inline: clamp(1rem, 3vw, 1.5rem);
        border: 1px solid var(--form-line);
        border-radius: var(--radius-lg);
        margin-top: .75rem;
    }
    details:first-of-type, .home { margin-top: 2rem; }
    details[open] { padding-bottom: .5rem; }
    summary {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        cursor: pointer;
        padding-block: 1.1rem;
    }
    summary::-webkit-details-marker { display: none; }
    summary::after {
        content: "";
        flex: none;
        width: .55rem;
        height: .55rem;
        border: solid var(--brand-blue);
        border-width: 0 2px 2px 0;
        transform: rotate(45deg);
    }
    details[open] summary::after { transform: rotate(225deg); }
    summary h2 { margin: 0; font-size: 1.15rem; line-height: 1.35; }
    summary:hover h2 { color: var(--brand-blue); }
    details[open] summary, h3 { border-bottom: 1px solid var(--form-line); }
    h3 { margin: 2rem 0 1rem; padding-bottom: .75rem; }
    .fees { list-style: none; padding: 0; }
    .fees li { display: flex; justify-content: space-between; flex-wrap: wrap; gap: .25rem 1rem; }
</style>

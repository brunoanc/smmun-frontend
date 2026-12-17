# SMMUN 2027 · Our Spark

[Sitio oficial de SMMUN](https://smmun.com) · Modelo de Naciones Unidas del Sureste Mexicano

Este repositorio contiene el sitio estático de SMMUN 2027, desarrollado con SvelteKit y TypeScript. La infraestructura del sitio y la publicación se administran en [brunoanc/smmun-gcp](https://github.com/brunoanc/smmun-gcp).

## Registro

La compilación oficial publica las convocatorias cerradas por defecto. Configura `VITE_ENABLE_REGISTRATION=true` y la URL de cada API para conectar los formularios. La página `/registro/` entonces consulta si cada convocatoria está abierta.

| Ruta | Trámites | Variable de compilación |
| --- | --- | --- |
| `/registro/delegaciones/` | Inscripción individual o en codelegación y selección de preferencias | `VITE_DELEGATION_API_URL` |
| `/registro/faculty/` | Alta o ampliación de una delegación oficial | `VITE_FACULTY_API_URL` |

![SvelteKit genera el sitio estático. Los formularios de smmun.com se comunican con las API de SMMUN Register.](assets/flujo-frontend.svg)

SMMUN Register gestiona el estado de las convocatorias, el catálogo, las solicitudes y los comprobantes. Los formularios consultan `GET /status` y envían `POST /submit`. Delegaciones también usa `POST /code` para validar códigos individuales.

## Desarrollo local

Usa Node.js `^20.19.0` o `>=22.12.0`.

```bash
npm ci
npm run dev
```

Para probar los formularios con servicios locales, inicia las funciones de registro y permite el origen exacto de Vite en cada API. En PowerShell, define las variables en la misma terminal antes de iniciar el servidor.

```powershell
$env:VITE_ENABLE_REGISTRATION = 'true'
$env:VITE_DELEGATION_API_URL = 'http://127.0.0.1:54321/functions/v1/delegation-registration'
$env:VITE_FACULTY_API_URL = 'http://127.0.0.1:54321/functions/v1/faculty-registration'
npm run dev
```

Usa datos y comprobantes ficticios en las pruebas. Las URL de las API son públicas y se incluyen en el JavaScript del navegador. Evita incluir credenciales.

## Verificación y publicación

```bash
npm run check
npm run build
npm run preview
```

La compilación genera `build/`. Para publicar con las convocatorias cerradas, deja sin definir `VITE_ENABLE_REGISTRATION`. La compilación omite las URL de registro incluso si están presentes en el entorno. Revisa la página de convocatorias y las dos rutas directas.

Antes de habilitar registros, confirma que las API oficiales acepten el origen del sitio y que delegaciones admita participantes sin el campo `experience`. Configura las URL como variables de proceso al compilar para incorporar sus orígenes a la política de seguridad de contenido. Si cambian las URL, vuelve a compilar. La apertura de cada convocatoria se controla desde su API.

## Estructura

- `src/lib/data/` contiene la edición, los comités y los recursos del sitio.
- `src/lib/registration/` contiene los clientes de las API y los campos de registro.
- `src/routes/registro/` contiene las convocatorias y los formularios. Los archivos `page.old.svelte` conservan las versiones anteriores.
- `static/` contiene imágenes, fuentes y documentos públicos.

# SMMUN 2027 - Our Spark

[🌐 smmun.com](https://smmun.com)

Página web oficial del Modelo de Naciones Unidas del Sureste Mexicano para la edición 2027, desarrollado con SvelteKit.

## Plataforma

Este repositorio contiene únicamente el frontend estático.

La infraestructura, backend, CI/CD y servicios en la nube se administran en [`brunoanc/smmun-gcp`](https://github.com/brunoanc/smmun-gcp).

## Desarrollo

Requiere Node.js `^22.17.0` o `>=24.0.0`.

```bash
npm ci
npm run dev
```

Antes de publicar cambios:

```bash
npm run check
npm run build
```

Para revisar la compilación:

```bash
npm run preview
```

## Estructura

```text
src/
├── lib/
│   ├── components/
│   ├── data/
│   ├── registration/
│   └── styles/
└── routes/

static/
└── assets/
    ├── fonts/
    ├── img/
    └── pdf/
```

## Configuración

La edición, el lema y los contactos se configuran en `src/lib/data/site.ts`.

## Formularios de registro

Los formularios de delegaciones y faculty se encuentran en `src/routes/registro/`. La API de delegaciones proporciona los comités y las opciones disponibles para cada modalidad.

Las imágenes de cada comité van en `static/assets/img/comites/<siglas>/`, numeradas desde `1.webp`. Usa minúsculas y sustituye los espacios por guiones bajos (`Corte IDH` → `corte_idh`). Agrega el texto alternativo de cada imagen en `src/lib/data/committeeSlides.ts`.

Para el carrusel, guarda una copia WebP de calidad 85 con el mismo nombre en la subcarpeta `preview/`. El enlace para ampliar abre la imagen original.

El registro está cerrado por defecto. Para habilitarlo, define las siguientes variables de entorno antes de ejecutar `npm run dev` o `npm run build`.

* `VITE_ENABLE_REGISTRATION=true`
* `VITE_DELEGATION_API_URL` con la URL de la API de delegaciones.
* `VITE_FACULTY_API_URL` con la URL de la API de faculty.

Cada API controla la apertura de su convocatoria. El backend proporciona los precios, las instrucciones de pago y las delegaciones disponibles.

Cada API controla la apertura y los requisitos de su convocatoria en `GET /status`. La edición debe coincidir con la del sitio. El reglamento de faculty consulta las tarifas en `GET /fees` de su API.

Para desactivar ambos formularios, usa `VITE_ENABLE_REGISTRATION=false`. Conserva las dos URL para que se pueda consultar el estado de los envíos pendientes.

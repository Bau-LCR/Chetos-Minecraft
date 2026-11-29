# Extender Chetos Minecraft

## Añadir un software de servidor

1. `src/types/index.ts`: añade el id a `SoftwareId`.
2. `src/lib/software.ts`: añade una entrada a `SOFTWARE` (descripción, compatibilidad con mods/plugins, requisitos, y de dónde sale su catálogo: `browser` si hay una API pública con CORS, o `backend`).
3. Si el catálogo es `browser`, añade su función en `src/services/catalog.ts`.
4. `src/lib/analyze.ts` (`MOD_LOADERS_ACCEPTED`) y `src/pages/Extensions.tsx` (`loadersFor`) si el software acepta mods/plugins de un loader nuevo.
5. Implementa la instalación en la API de administración.

## Añadir una propiedad de `server.properties`

1. Añade el campo a `ServerDraft` (`src/types/index.ts`) y su valor por defecto en `DEFAULT_DRAFT` (`src/lib/draft.ts`).
2. Añade **una línea** a la tabla `PROPS` (clave, campo, tipo). La generación, la importación y el envío a la API la recogen solos.
3. Añade su validación en `validateDraft` y su control en `src/pages/Config.tsx`.

## Añadir una sección al panel

1. Crea `src/pages/MiSeccion.tsx`. Para datos reales usa `useAdminResource` y el componente `Resource` (muestra «Pendiente de conexión» sin API).
2. Registra la ruta en `src/App.tsx` y el enlace en `NAV` de `src/components/Layout.tsx`.
3. Añade el endpoint a `src/services/adminApi.ts` y a `docs/API_ADMINISTRACION.md`.

## Principios

- **Nunca** mostrar datos inventados como si fueran reales; si falta un dato, «—» y la razón.
- Las acciones destructivas llevan `ConfirmDialog` (con `requireText` si son irreversibles).
- Ninguna acción simula éxito sin que la API lo confirme.

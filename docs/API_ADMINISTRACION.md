# Contrato de la API de administración

El panel (frontend estático) **no** controla el servidor directamente. Habla con una **API de administración** que corre en la máquina anfitriona. Este documento define lo que el panel espera (`src/services/adminApi.ts`). La API en sí **todavía no está implementada**: se conectará en una etapa posterior. Puedes implementarla en el lenguaje que prefieras mientras respete este contrato y las reglas de seguridad.

## Reglas obligatorias de seguridad

1. **Solo HTTPS** (por ejemplo con Caddy o un túnel de Cloudflare delante). Desde GitHub Pages el navegador bloquea HTTP.
2. **Autenticación en todos los endpoints** salvo `GET /v1/health`: cabecera `Authorization: Bearer <token>`.
   - Con Supabase, el token es el `access_token` (JWT) de la sesión. La API debe verificar firma, expiración y emisor, y comprobar que el `sub` figura en `panel_members` con el rol necesario (`viewer` solo lectura; `admin`/`owner` para acciones).
3. **CORS** restringido al origen exacto del panel (`https://TU_USUARIO.github.io`). Nunca `*` con credenciales.
4. **Sin ejecución arbitraria.** Prohibido pasar texto del cliente a una shell. El arranque del proceso lo construye la API con parámetros validados (RAM, versión, rutas propias). El panel jamás envía argumentos de JVM.
5. **Consola:** los comandos se comparan con una **lista de comandos permitidos** de Minecraft (por ejemplo `list`, `say`, `whitelist`, `op`, `ban`, `save-all`…). Se rechazan saltos de línea y longitudes > 256. No existe ningún endpoint que ejecute comandos del sistema operativo.
6. **Archivos:** resolver cada ruta con `realpath` dentro del directorio de datos del servidor y rechazar `..`, rutas absolutas, enlaces simbólicos que salgan del directorio y nombres con caracteres de control. Límite de tamaño de subida y de edición (512 KB para texto).
7. **Mundos y mods subidos:** validar tipo y estructura en el servidor (el análisis del navegador es solo ayuda). Nunca sobrescribir un mundo existente al importar.
8. **Instalación desde Modrinth:** el panel envía solo `projectId`, `loader` y `gameVersion`. La API consulta la API oficial de Modrinth, elige una versión compatible, descarga **solo desde el CDN oficial de Modrinth**, verifica el hash SHA-512 y rechaza si no hay versión compatible. No instala dependencias ni versiones incompatibles automáticamente.
9. **Límites de tasa**, registro de auditoría y proceso de Minecraft con un usuario del sistema **sin privilegios**.
10. **RCON**, si se usa internamente, escucha solo en `127.0.0.1` y nunca se abre en el firewall.

## Formato de errores

```json
{ "error": { "code": "invalid_path", "message": "Texto legible en español" } }
```
El panel muestra `error.message` al usuario. Códigos HTTP habituales: 400, 401, 403, 404, 409, 413, 422, 429, 500.

## Endpoints

| Método y ruta | Descripción | Respuesta |
|---|---|---|
| `GET /v1/health` | Estado de la API (sin auth) | `{ ok, version?, apiVersion? }` |
| `GET /v1/server/status` | Estado del servidor | `ServerStatus` (ver abajo) |
| `POST /v1/server/start` `stop` `restart` `kill` | Ciclo de vida. `stop`/`restart` guardan el mundo antes. `kill` solo si `killSupported` | `204` |
| `GET /v1/host` | Recursos reales de la máquina | `HostInfo` |
| `GET /v1/server/config` | Propiedades actuales | `{ properties: {clave: valor}, software?, mcVersion?, ramMb? }` |
| `PUT /v1/server/config` | Aplica configuración | body `{ properties, software, mcVersion, ramMb, applyMode: "on-next-restart" \| "restart-now" }` → `{ restartRequired? }` |
| `GET/PUT /v1/server/lifecycle` | Reinicio programado y recuperación | `{ schedule, recovery }` |
| `GET /v1/catalog/{software}/versions` | Versiones disponibles (Paper, Purpur, Forge, NeoForge…) | `{ versions: string[] }` |
| `GET /v1/mods` · `GET /v1/plugins` | Instalados | `ExtensionItem[]` |
| `POST /v1/mods` · `POST /v1/plugins` | Subida `multipart/form-data` (`file`) | `ExtensionItem` |
| `POST /v1/{mods\|plugins}/install` | `{ source: "modrinth", projectId, loader?, gameVersion? }` | `ExtensionItem` |
| `PATCH /v1/{mods\|plugins}/{id}` | `{ enabled }` | `204` |
| `DELETE /v1/{mods\|plugins}/{id}` | Desinstala | `204` |
| `GET /v1/players` | Jugadores conocidos | `PlayerRecord[]` |
| `POST /v1/players/{nombre}/{acción}` | `whitelist-add` `whitelist-remove` `op` `deop` `kick` `ban` `unban`; body opcional `{ reason }` | `204` |
| `POST /v1/console/ticket` | Ticket de un solo uso (≤ 30 s) | `{ url: "wss://…", ticket }` |
| `GET wss://…?ticket=` | Flujo de líneas: texto plano o `{ "line": "…" }` / `{ "lines": [...] }` | — |
| `GET /v1/console/history?lines=200` | Últimas líneas | `{ lines: string[] }` |
| `POST /v1/console/command` | `{ command }` (sin `/`) | `204` |
| `GET /v1/worlds` · `DELETE /v1/worlds/{id}` | Lista / elimina (no el activo) | `WorldInfo[]` |
| `POST /v1/worlds/import` | `multipart` (`file`, `name`) | `WorldInfo` |
| `GET /v1/worlds/{id}/download` | ZIP | binario |
| `GET /v1/files?path=` | Lista un directorio | `FileEntry[]` |
| `GET /v1/files/content?path=` · `PUT /v1/files/content` | Leer / escribir texto (`{ path, content }`) | `{ content }` / `204` |
| `POST /v1/files/upload` | `multipart` (`path`, `file`) | `204` |
| `POST /v1/files/mkdir` · `POST /v1/files/rename` | `{ path }` · `{ from, to }` | `204` |
| `DELETE /v1/files?path=` · `GET /v1/files/download?path=` | Elimina / descarga | `204` / binario |
| `GET/POST /v1/backups` | Lista / crea (`{ name? }`) | `BackupInfo[]` / `BackupInfo` |
| `DELETE /v1/backups/{id}` · `POST /v1/backups/{id}/restore` · `GET /v1/backups/{id}/download` | Elimina / restaura / descarga | `204` / `204` / binario |

Los tipos completos están en `src/types/index.ts` (`ServerStatus`, `HostInfo`, `ExtensionItem`, `PlayerRecord`, `WorldInfo`, `FileEntry`, `BackupInfo`).

### Notas de comportamiento

- `ServerStatus.state` ∈ `offline | starting | online | stopping | restarting | error`. Los campos opcionales que no se conozcan **se omiten**: el panel muestra «—» y nunca inventa valores.
- `HostInfo.maxServerRamMb` lo decide la API (RAM total menos margen para el sistema). El panel no deja pasar de ese valor.
- Recuperación tras fallo: `recovery.maxAttempts` ∈ 1–5. Al agotarse, el estado pasa a `error` y no se reintenta.
- Restaurar un backup debe crear antes un backup de seguridad o exigir que el servidor esté detenido.
- Mientras la API no exista, todas las pantallas que dependen de ella muestran «Pendiente de conexión».

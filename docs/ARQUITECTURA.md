# Arquitectura

```
 Navegador (GitHub Pages, estático)
   │  HTTPS + token de sesión (Supabase JWT)
   ▼
 API de administración  ──►  Supabase (usuarios, rol, auditoría)   [consulta/verifica]
   │  (en la máquina anfitriona, usuario sin privilegios)
   ▼
 Proceso de Minecraft  +  directorio de datos (/srv/minecraft)
```

| Capa | Responsabilidad | Estado |
|---|---|---|
| **Frontend** (este repositorio) | Interfaz, borrador de configuración, validación local, análisis de archivos | ✅ Implementado |
| **Base de datos** (Supabase) | Autenticación, usuarios autorizados, configuración, historial | 🔌 Preparado (`supabase/schema.sql`), sin conectar |
| **API de administración** | Único componente que toca el servidor: ciclo de vida, consola, archivos, backups | 🔌 Contrato definido, **sin implementar** |
| **Máquina anfitriona** | Java, firewall, almacenamiento, systemd | 📄 Requisitos documentados |
| **Proceso de Minecraft** | El servidor en sí | Lo gestiona la API |

## Decisiones de diseño

- **Frontend estático.** React + TypeScript + Vite; `base: './'` y `HashRouter` (rutas `#/panel/...`) para que funcione bajo `https://usuario.github.io/<repositorio>/` sin importar el nombre del repo y sin 404 al recargar.
- **Separación estricta.** El navegador nunca recibe SSH, claves de la máquina ni `service_role`. Solo conoce la URL de la API y su token de sesión.
- **Sin datos falsos.** `useAdminResource` devuelve `unavailable` si no hay API; la UI muestra «Pendiente de conexión». Los estados del servidor incluyen `Conectando` e `Integración no disponible`.
- **Borrador local.** La configuración deseada vive en `localStorage` (`chetos.draft.v1`) y solo cambia el servidor cuando se aplica mediante la API, con validación previa.
- **Catálogos reales o nada.** Mojang, Fabric Meta y Quilt Meta se consultan desde el navegador bajo petición. Paper, Purpur, Forge y NeoForge los resuelve la API (por ejemplo, la API de descargas de PaperMC exige una cabecera `User-Agent` identificable que el navegador no puede fijar, y su versión v2 fue retirada en favor de la v3).
- **Defensa en profundidad.** Las validaciones del navegador (rutas, nombres, análisis de .jar/.zip, longitud de comandos) mejoran la experiencia; **la API debe repetirlas todas**.

## Almacenamiento en el navegador

| Clave | Contenido | Dónde |
|---|---|---|
| `chetos.draft.v1` | Borrador de configuración | `localStorage` |
| `chetos.adminApiUrl` | URL de la API definida desde Integraciones | `localStorage` |
| `chetos.adminToken` | Token manual (solo sin Supabase) | `sessionStorage` (se borra al cerrar la pestaña) |

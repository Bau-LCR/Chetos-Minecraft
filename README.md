# Chetos Minecraft

Panel web privado para **crear, configurar y administrar un único servidor de Minecraft** para jugar con amigos. Tiene identidad visual propia y una organización inspirada en los paneles de hosting de servidores, sin copiar ningún recurso de terceros.

Es una aplicación **estática** (React + TypeScript + Vite) pensada para publicarse en **GitHub Pages**. El control real del servidor se hará más adelante mediante una **API de administración** en una máquina remota (por ejemplo, Oracle Cloud) y **Supabase** para el acceso privado.

> **Principio del proyecto: nada de datos falsos.** Si algo no está conectado, el panel lo dice («Pendiente de conexión», «Integración no disponible») y no simula éxito ni métricas.

---

## Qué funciona hoy y qué está pendiente

| | Estado |
|---|---|
| Interfaz completa, navegación, responsive, accesibilidad básica | ✅ Funciona |
| Diseñar y validar la configuración completa; **importar y descargar `server.properties`** | ✅ Funciona (borrador guardado en tu navegador) |
| Elegir versión y software (catálogos reales de Mojang, Fabric y Quilt) | ✅ Funciona con Internet; si el servicio falla, lo indica |
| Analizar `.jar` de mods/plugins (loader, versión, dependencias, compatibilidad) | ✅ Funciona en el navegador |
| Validar mundos `.zip` antes de importarlos | ✅ Funciona en el navegador |
| Calcular el hash SHA-1 de un resource pack | ✅ Funciona en el navegador |
| Buscar mods/plugins en **Modrinth** (API oficial) | ✅ Funciona con Internet |
| Estado, iniciar/detener/reiniciar, consola, jugadores, archivos, mundos, backups, mods/plugins instalados, métricas | 🔌 **Diseñado y listo; requiere la API de administración** |
| Catálogos de Paper, Purpur, Forge y NeoForge | 🔌 Los resuelve la API de administración |
| Inicio de sesión, usuarios autorizados, borrador en la nube, auditoría | 🔌 **Requiere Supabase** (esquema incluido) |

La API de administración **no está implementada** en este repositorio: aquí está su contrato completo ([docs/API_ADMINISTRACION.md](docs/API_ADMINISTRACION.md)). Varias pantallas «conectadas» se comprobaron con un navegador real contra respuestas simuladas, pero **no contra una API ni un servidor Minecraft reales**.

## Funcionalidades

- **Panel:** estado (Apagado, Iniciando, En línea, Deteniendo, Reiniciando, Error, Conectando, Integración no disponible), versión, software, RAM, CPU, jugadores, tiempo activo, dirección, eventos y errores, mundo, accesos rápidos y controles con confirmación.
- **Configuración:** nombre, descripción, MOTD con vista previa de colores, límite de jugadores, dificultad, modo de juego, PvP, vuelo, bloques de comandos, whitelist, online-mode, protección de spawn, distancias, entidades, mundo, puerto y más, con validación.
- **Software y versión:** Vanilla, Paper, Purpur, Fabric, Forge, NeoForge y Quilt; flujo «primero versión, luego software compatible». Arquitectura para añadir más.
- **Mods y plugins** (separados): instalados, activar/desactivar, desinstalar, dependencias, advertencias, filtros, análisis previo de archivos y búsqueda en Modrinth.
- **Jugadores:** whitelist, OP, kick, ban/unban, información y filtros, siempre con confirmación.
- **Consola:** registros con búsqueda, filtros por nivel, pausa/reanudar, limpiar vista, historial de comandos y envío de comandos autorizados.
- **Mundos, archivos, backups, resource packs, RAM, ciclo de vida** (reinicios programados con avisos y recuperación limitada a 1–5 intentos) y **autenticación premium/no premium** con advertencias de riesgo.

## Tecnologías

React 19 · TypeScript · Vite · React Router (`HashRouter`) · lucide-react (iconos SVG) · Supabase JS (carga diferida) · Vitest. Fuentes (Space Grotesk y JetBrains Mono) incluidas en el paquete: no se piden a servidores externos.

## Estructura

```
.github/workflows/deploy.yml   Publicación automática en GitHub Pages
docs/                          API de administración, Oracle Cloud, Supabase, arquitectura, extender
supabase/schema.sql            Tablas y políticas RLS (para revisar y aplicar)
public/                        Favicon, manifest (PWA instalable) e iconos
src/
  components/                  Layout, modales, estado, formularios, avisos
  pages/                       Una página por sección del panel
  lib/                         Lógica pura y probada: server.properties, validación, ZIP, análisis
  services/                    Cliente de la API, catálogos, Modrinth, Supabase
  state/                       Estado global: borrador, conexión, sesión, avisos
  config/                      Variables de entorno y configuración en tiempo de ejecución
```

## Ejecutarlo en tu computadora

Necesitas [Node.js](https://nodejs.org) 22 (LTS) o superior.

```bash
npm ci            # instala dependencias exactas
npm run dev       # servidor local en http://localhost:5173
npm test          # pruebas de la lógica
npm run typecheck # verificación de tipos
npm run build     # compila en la carpeta dist/
```

Para probar integraciones en local, copia `.env.example` a `.env.local` y rellena lo que necesites (todas las variables son opcionales).

## Subirlo a GitHub y publicarlo (paso a paso)

1. En <https://github.com/new> crea el repositorio **Chetos Minecraft**. GitHub convertirá el espacio en guion: la dirección será `https://github.com/TU_USUARIO/Chetos-Minecraft`. *(Para Pages gratis el repositorio debe ser público. Esto no es un problema: el código no contiene secretos y la protección real está en Supabase y la API.)*
2. Sube el contenido de esta carpeta. Desde una terminal dentro de ella:
   ```bash
   git init
   git add .
   git commit -m "Primera versión de Chetos Minecraft"
   git branch -M main
   git remote add origin https://github.com/TU_USUARIO/Chetos-Minecraft.git
   git push -u origin main
   ```
   *(También puedes usar GitHub Desktop. Si subes archivos arrastrándolos en la web, asegúrate de que la carpeta oculta `.github` también se suba: contiene el workflow.)*
3. En el repositorio: **Settings → Pages → Build and deployment → Source: «GitHub Actions»**.
4. Entra en la pestaña **Actions**: el workflow «Publicar en GitHub Pages» se ejecuta solo tras cada `push` a `main` (también puedes lanzarlo con *Run workflow*). Instala dependencias, verifica tipos, ejecuta pruebas, compila y publica.
5. Cuando termine en verde, tu panel estará en `https://TU_USUARIO.github.io/Chetos-Minecraft/`.

El panel usa rutas relativas y `HashRouter`, así que **no hay que editar nada** según el nombre del repositorio y recargar cualquier sección no da error 404.

> Si GitHub Actions te avisa de versiones antiguas de alguna acción, actualiza el número de versión en `.github/workflows/deploy.yml`.

## Variables de entorno

Todas son **públicas** (terminan dentro del JavaScript). **Nunca** pongas secretos. En GitHub se definen en *Settings → Secrets and variables → Actions → pestaña **Variables***.

| Variable | Para qué sirve |
|---|---|
| `VITE_ADMIN_API_URL` | URL HTTPS de la API de administración. Vacía = «Integración no disponible». |
| `VITE_SUPABASE_URL` | URL del proyecto Supabase. |
| `VITE_SUPABASE_ANON_KEY` | Clave **anon/publishable** de Supabase (jamás `service_role`/`secret`). |
| `VITE_SERVER_ADDRESS` | Dirección pública para mostrar/copiar (opcional), p. ej. `mc.tu-dominio.com`. |

Además, la URL de la API puede probarse sin recompilar desde **Integraciones** (se guarda solo en tu navegador).

## Conectar Supabase después

Resumen: crear proyecto → cerrar registros públicos → crear tu usuario → ejecutar `supabase/schema.sql` → darte de alta como `owner` → copiar URL y clave anon a las variables de GitHub. Guía completa: [docs/SUPABASE.md](docs/SUPABASE.md).

## Conectar Oracle Cloud / la máquina anfitriona después

Guía de requisitos, firewall y estructura: [docs/ORACLE_CLOUD.md](docs/ORACLE_CLOUD.md). Contrato de la API que deberás implementar: [docs/API_ADMINISTRACION.md](docs/API_ADMINISTRACION.md).

Requisitos mínimos de la máquina: Linux 64 bits (Ubuntu 24.04 recomendado), ARM o x86_64, Java acorde a tu versión de Minecraft, ≥ 2 GB de RAM para Minecraft (más con mods), ≥ 20 GB de disco, IP pública, TCP 25565 abierto (en el firewall de la nube **y** del sistema) y la API detrás de HTTPS. **Las condiciones gratuitas de Oracle cambian con el tiempo (recortaron recientemente el plan ARM): verifícalas antes de contar con ellas.**

## Seguridad: lo que debes saber

- GitHub Pages es **público**: cualquiera puede abrir la web. Lo que protege el servidor es que **la API exija autenticación** (token de Supabase) y valide todo. Ocultar botones en el panel no es seguridad.
- El panel nunca contiene claves SSH ni credenciales de la máquina, ni ejecuta comandos del sistema operativo. La consola solo envía comandos de Minecraft, que la API valida contra una lista permitida.
- Las rutas de archivos se restringen al directorio del servidor (el panel rechaza `..` y la API debe volver a comprobarlo).
- Las descargas de mods se hacen **en la API**, solo desde Modrinth y verificando el hash; el panel no descarga ni instala nada de fuentes desconocidas.
- Los tests del repositorio incluyen casos de rutas peligrosas (`..`, zip-slip) y de validación.

## Qué se verificó antes de entregar

- `npm run typecheck`, `npm test` (14 pruebas de la lógica: `server.properties`, validación, rutas, lector ZIP, análisis de mods/plugins/mundos) y `npm run build` pasan sin errores.
- Se sirvió la compilación bajo una subruta (como en GitHub Pages) y se recorrieron **todas las secciones en escritorio y móvil** con Chromium: sin errores de consola, sin recursos 404 y sin desbordes horizontales.
- Los flujos «conectados» (estado, jugadores, mods, archivos, backups…) se probaron contra respuestas simuladas, solo para pruebas (no incluidas en el repositorio).
- No hay secretos en el repositorio (`.env*` ignorado; solo `.env.example` vacío).

**Sin comprobar:** el contacto real con los catálogos de Mojang/Fabric/Quilt y con Modrinth (el entorno donde se construyó no tenía acceso a esos dominios; si algún servicio no admite CORS desde el navegador, el panel muestra el error y puedes escribir la versión a mano), el WebSocket de la consola y todo lo que depende de una API real.

## Documentación adicional

- [Arquitectura](docs/ARQUITECTURA.md)
- [Contrato de la API de administración](docs/API_ADMINISTRACION.md)
- [Oracle Cloud y máquina anfitriona](docs/ORACLE_CLOUD.md)
- [Supabase](docs/SUPABASE.md)
- [Extender el panel](docs/EXTENDER.md)


## Preparación para un proveedor externo

La arquitectura de integración y sus requisitos de seguridad están documentados en [docs/INTEGRACION_HOSTING.md](docs/INTEGRACION_HOSTING.md). No hay un proveedor conectado ni un servidor real provisionado: primero debe verificarse un servicio compatible y sus condiciones.

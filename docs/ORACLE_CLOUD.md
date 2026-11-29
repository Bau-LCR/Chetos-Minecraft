# Preparar la máquina anfitriona (Oracle Cloud u otra)

Este documento explica **qué necesita** la máquina donde correrá Minecraft y la API de administración. El panel funciona sin esto (verás «Pendiente de conexión»); esta etapa la harás cuando quieras tener un servidor real.

> **Importante: no des nada por hecho.** Las condiciones del nivel gratuito de Oracle cambian. En 2026 Oracle **redujo** la asignación gratuita de las instancias ARM (según su documentación y la prensa técnica, a **2 OCPU y 12 GB de RAM**; fuentes antiguas hablan de 4 OCPU / 24 GB). Comprueba siempre las cifras vigentes en la documentación oficial «Always Free Resources» de Oracle y en la consola de tu cuenta antes de planificar la RAM de Minecraft. Este proyecto no activa ningún servicio de pago y no asume que haya capacidad disponible: a veces Oracle no tiene instancias ARM libres en tu región.

## Riesgos conocidos del nivel gratuito

- **Disponibilidad:** puede aparecer «Out of capacity» al crear la instancia ARM. Se reintenta más tarde o se prueba otra región (la región de la cuenta no se cambia después).
- **Recuperación de instancias inactivas:** Oracle puede reclamar instancias Always Free con uso muy bajo durante días. Un servidor con pocos jugadores puede entrar en ese caso. Consulta los criterios vigentes y vigila el aviso por correo.
- **Cuenta:** se pide una tarjeta para verificar identidad. Mantén tu cuenta como «Always Free» y revisa que no se hayan creado recursos de pago.
- **Alternativa:** cualquier VPS Linux o un PC propio sirve igual; la API de administración no depende de Oracle.

## Requisitos de la máquina

| Elemento | Requisito |
|---|---|
| Sistema operativo | Linux 64 bits. Recomendado **Ubuntu 24.04 LTS** (o 22.04). |
| Arquitectura | **ARM (aarch64)** o **x86_64**. Minecraft Java corre en ambas con OpenJDK; algunos mods con bibliotecas nativas solo existen para x86_64. |
| Java | Depende de la versión de Minecraft: Java 8 (≤ 1.16), 16 (1.17), 17 (1.18–1.20.4), 21 (1.20.5–1.21.x). **Las versiones nuevas pueden exigir otro Java:** mira la ficha oficial de la versión que elijas. Instala OpenJDK (Temurin o el paquete de Ubuntu). |
| RAM | Mínimo práctico: 2 GB para Vanilla/Paper con pocos jugadores; 4 GB o más con mods. Deja siempre ~1 GB libre para el sistema y la API. |
| Almacenamiento | 20 GB como base; suma el tamaño del mundo × número de backups. Disco de arranque de 50 GB es habitual en Oracle. |
| CPU | Minecraft depende sobre todo del rendimiento de **un** núcleo; 2 núcleos son suficientes para un grupo de amigos. |
| Red | IP pública (reservada si es posible). Salida a Internet para descargar el servidor y consultar Modrinth. |
| Hora | Zona horaria definida (los reinicios programados usan la hora de la máquina). |

## Puertos y firewall

Hay **dos** firewalls que abrir: el de la nube (en Oracle: *Security List* o *Network Security Group* de tu VCN) y el del sistema (`ufw`/`iptables`; en las imágenes de Oracle suele venir con reglas restrictivas).

| Puerto | Uso | ¿Abrir a Internet? |
|---|---|---|
| TCP **25565** (el definido en `server-port`) | Servidor Minecraft Java | Sí |
| TCP **443** | API de administración (detrás de HTTPS) | Sí, solo si el panel lo usa desde Internet |
| TCP **22** | SSH | Limítalo a tu IP si puedes; solo con clave, sin contraseña |
| TCP 25575 (RCON) | Control interno | **No** (solo `127.0.0.1`) |

## Estructura recomendada (cuando llegue el momento)

1. Crear un usuario del sistema sin privilegios (`minecraft`) y un directorio de datos (`/srv/minecraft`). La API solo debe poder leer/escribir ahí.
2. Un servicio `systemd` para el proceso de Minecraft y otro para la API de administración. Reinicio automático **con límite** de intentos (`StartLimitBurst`).
3. HTTPS para la API con Caddy (certificados automáticos) o con un túnel de Cloudflare, usando un dominio o subdominio propio.
4. Backups en el disco y, si quieres, copia externa. Define una cuota para no llenar el disco.
5. Registros en archivos con rotación.

## Qué NO hacer

- No pongas claves SSH, contraseñas ni tokens en este repositorio ni en variables `VITE_*` (acaban en el JavaScript público).
- No abras RCON a Internet.
- No ejecutes Minecraft ni la API como `root`.
- No uses la IP de la máquina sin HTTPS para la API: el navegador la bloqueará desde GitHub Pages.

## Cómo se conecta con el panel

Cuando tengas la API funcionando en `https://admin.tu-dominio.com`:

1. En GitHub: *Settings → Secrets and variables → Actions → Variables* → crea `VITE_ADMIN_API_URL` con esa URL y vuelve a ejecutar el workflow; **o** pega la URL en el panel (*Integraciones*) para probarla sin recompilar.
2. En la API, permite CORS solo desde `https://TU_USUARIO.github.io`.
3. Usa «Probar conexión» en *Integraciones*.

El contrato completo está en [API_ADMINISTRACION.md](API_ADMINISTRACION.md).

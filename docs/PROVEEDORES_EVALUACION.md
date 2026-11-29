# Evaluación de proveedores para Chetos Minecraft

## Objetivo
Provisionar servidores de Minecraft desde la interfaz de Chetos Minecraft (no desde el panel manual del proveedor).

## Candidato investigado: Enzonic Cloud
La web pública presenta un REST API de creación y gestión de servidores y un ejemplo de despliegue por HTTP. También anuncia un nivel gratuito, pero su API describe facturación por hora y créditos; no se considera comprobado que el endpoint API de provisioning sea utilizable sin costo.

**Estado: NO CONECTADO / NO VALIDADO.** No crear recursos ni colocar claves hasta confirmar límites gratuitos, términos, acceso API, autenticación y autorizaciones.

## Sonic
No se verificó documentación pública de una API de provisioning que permita crear servidores desde Chetos Minecraft. El flujo de creación del panel web por sí solo no cumple la integración requerida.

## Diseño de integración
1. UI Chetos Minecraft envía configuración al backend.
2. Backend autentica al usuario y valida configuración/quotas.
3. Adapter de proveedor solicita provisioning mediante API documentada.
4. Backend guarda ID del recurso y estado; UI refleja estados reales.
5. Operaciones posteriores (start/stop, consola, archivos, mods, backup) se implementan solo cuando API y permisos estén documentados.

## Gate de seguridad y costos
- Revisión adulta del proveedor, registro y condiciones del servicio.
- No almacenar claves en GitHub Pages, código cliente ni repositorio.
- No habilitar creación que pueda generar cargos sin consentimiento y límites claros.
- Nunca reportar una creación como exitosa sin confirmación real del proveedor.

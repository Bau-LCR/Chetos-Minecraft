# Estado de provisioning y bloqueo de hosting

## Implementado
- Solicitudes autenticadas por JWT a Edge Function `server-provision`.
- Validación backend de nombre, edición, software, versión y memoria.
- Persistencia en `server_creation_requests`, con políticas RLS para filas propias.
- Cliente TypeScript `src/services/provisioning.ts` para invocar el endpoint y exigir una respuesta de solicitud válida.
- El cliente distingue el estado `awaiting_provider`; no muestra un servidor como creado.

## No implementado / bloqueo real
- No se ha verificado un proveedor con API de creación de servidores que ofrezca un recurso permanente, gratis, sin tarjeta y sin facturación.
- No se han creado cuentas, contratado recursos, ni ingresado secretos.
- Por eso el endpoint todavía guarda solicitudes y **no crea instancias Minecraft reales**.

## Requisitos para habilitar un adaptador
1. API documentada que permita provisioning desde un servicio externo.
2. Plan de uso claramente gratis y sin tarjeta ni riesgo de cargos.
3. Credenciales server-side (nunca en GitHub Pages ni el navegador).
4. Restricciones de cuota, RAM, región y ciclo de vida verificadas.
5. Revisión del proveedor y de sus términos por el titular/adulto responsable antes de conectar cuentas o recursos.

## Estados de solicitud
- `awaiting_provider`: solicitud registrada; aún no hay host.
- `queued`, `provisioning`, `running`, `failed`, `cancelled`: estados reservados para una integración posterior; no se asignan actualmente por este endpoint.

## Operación
La función requiere Supabase Auth y JWT. El frontend debe invocarla solo desde una sesión autenticada. Nunca guardar claves de proveedor en variables Vite, código cliente, repo o localStorage.

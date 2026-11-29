# Backend de provisioning (fase inicial)

Supabase Edge Function `server-provision` está desplegada en el proyecto Chetos-Minecraft.

## Endpoint
`POST https://nrmraduodlzrfxzpzbck.supabase.co/functions/v1/server-provision`

Requiere JWT Supabase (verify_jwt habilitado). No aceptar credenciales de proveedores en el cliente.

Payload:
```json
{ "name":"Mi servidor", "edition":"java", "version":"1.21.4", "software":"paper", "memoryMb":2048 }
```

Valida identidad, campos y límites, y guarda una solicitud en `public.server_creation_requests` con estado `awaiting_provider`. RLS permite insertar y leer únicamente solicitudes propias. **No crea servidores ni contacta proveedores** hasta que se verifique un proveedor compatible y autorizado.

## Estado
- `awaiting_provider`: guardado; integración externa pendiente.
- Otros estados reservados para etapas posteriores.

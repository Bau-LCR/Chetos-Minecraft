# Backend de provisioning (fase inicial)

Supabase Edge Function `server-provision` está desplegada en el proyecto Chetos-Minecraft.

## Endpoint
`POST https://nrmraduodlzrfxzpzbck.supabase.co/functions/v1/server-provision`

Requiere autenticación Supabase JWT (verify_jwt habilitado). No aceptar credenciales de proveedores en el cliente.

Payload de validación:
```json
{ "name":"Mi servidor", "edition":"java", "version":"1.21.4", "software":"paper", "memoryMb":2048 }
```

La función valida identidad, campos, versión, software y memoria. Actualmente devuelve `provider_unconfigured` (HTTP 409) y **no crea recursos**. El adaptador de provisioning queda bloqueado hasta validar un proveedor gratuito, autorizado, API documentada y límites claros.

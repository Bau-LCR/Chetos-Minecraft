# Conectar Supabase (opcional, recomendado)

Supabase aporta **inicio de sesión**, la lista de **usuarios autorizados**, el **borrador de configuración en la nube** y el **historial de acciones**. Sin Supabase el panel funciona, pero **cualquiera que abra la web ve el panel** (GitHub Pages es público). Eso es inofensivo mientras no haya API conectada; en cuanto la tengas, **activa Supabase** y exige autenticación en la API.

## Pasos

1. Crea un proyecto en <https://supabase.com> (el plan gratuito basta).
2. **Cierra los registros públicos:** en *Authentication* desactiva «Allow new users to sign up» (el nombre exacto puede variar según la versión del panel de Supabase). Así solo entran quienes tú crees.
3. Crea tu usuario: *Authentication → Users → Add user* (correo + contraseña).
4. Abre *SQL Editor*, pega el contenido de [`supabase/schema.sql`](../supabase/schema.sql), **léelo** y ejecútalo.
5. En el mismo editor, da de alta al propietario (edita tu correo):
   ```sql
   insert into public.panel_members (user_id, role)
   select id, 'owner' from auth.users where email = 'TU_CORREO@ejemplo.com';
   ```
   Para amigos con acceso: rol `admin` (pueden actuar) o `viewer` (solo ver).
6. Copia de *Project Settings → API*: la **URL del proyecto** y la clave **anon / publishable**.
7. En GitHub: *Settings → Secrets and variables → Actions → pestaña Variables* crea:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
8. Vuelve a ejecutar el workflow (*Actions → Publicar en GitHub Pages → Run workflow*).

## Reglas de seguridad

- **Nunca** pongas la clave `service_role` ni una clave `secret` en el frontend. El panel la rechaza si la detecta, pero la regla es tuya.
- La clave anon/publishable es pública por diseño: la protección real son las **políticas RLS** del esquema. Revísalas antes de ejecutar.
- Si una clave privilegiada se filtró alguna vez, **rótala** en Supabase.
- La API de administración debe verificar el JWT de Supabase y consultar `panel_members` (ver [API_ADMINISTRACION.md](API_ADMINISTRACION.md)). Que el panel oculte botones **no** es seguridad.

## Qué guarda cada tabla

| Tabla | Contenido | Quién lee | Quién escribe |
|---|---|---|---|
| `panel_members` | Usuarios autorizados y su rol | Cada usuario su fila | Solo tú, desde el SQL Editor |
| `server_settings` | Borrador de configuración (1 fila) | Miembros | `owner`, `admin` |
| `audit_log` | Acciones (solo se añade) | `owner`, `admin` | `owner`, `admin` (su propio `user_id`) |

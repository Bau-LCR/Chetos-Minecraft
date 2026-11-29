# Preparación para integrar un proveedor de hosting

## Estado

Esta guía prepara el proyecto para un proveedor externo, pero **no conecta, crea ni inicia un servidor real**. El proveedor todavía debe seleccionarse y comprobarse de forma independiente: las ofertas gratuitas, la disponibilidad, las API y los límites cambian.

## Diseño objetivo

- Frontend: GitHub Pages; no recibe ni almacena secretos de hosting.
- Auth: Supabase Auth y membresía panel_members.
- Backend: una API/Edge Function intermediaria, que valida la sesión y permisos antes de solicitar operaciones al proveedor.
- Hosting: proveedor remoto con recursos de CPU/RAM/disco y capacidad de ejecutar Minecraft.
- API del proveedor: credenciales guardadas únicamente en el backend, no en variables VITE_*, el navegador, commits o logs.

## Requisitos que debe cumplir el proveedor antes de integrarlo

1. Oferta gratuita verificable y límites claramente publicados.
2. API documentada y autorización para automatizar la administración.
3. Soporte para Java Minecraft y el software/arquitectura elegido.
4. Capacidad, RAM, CPU, almacenamiento y política de suspensión explícitos.
5. Identificador de servidor, estado, operaciones de ciclo de vida y consulta de recursos.
6. Restricciones de edad, uso y facturación revisadas con un adulto responsable.

## Etapas de integración

1. Confirmar las capacidades y términos del proveedor.
2. Definir adaptador específico del proveedor; evitar acoplar la UI a su API.
3. Implementar backend con autenticación, permisos, validación de entradas, límites de tasa y auditoría.
4. Pruebas de contrato en entorno de prueba o simulador, sin afirmar que un servidor real está disponible.
5. Conectar las pantallas existentes solo después de superar las verificaciones.

## Seguridad

- No poner credenciales en el cliente ni en el repositorio.
- No exponer endpoints administrativos sin autenticación y autorización.
- No ejecutar texto del usuario en una shell.
- Revalidar archivos, rutas y operaciones en el servidor.
- Restringir CORS a los orígenes necesarios.
- No aceptar acciones de creación, destrucción o cambios de recursos sin comprobar permisos.
- No habilitar facturación ni recursos de pago sin consentimiento explícito.

## Situación actual

El panel y su contrato de API son independientes del proveedor. Esta preparación documental no modifica la infraestructura, no crea recursos externos y no constituye una integración funcional.
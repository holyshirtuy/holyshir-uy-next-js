# Admin · operaciones DROP 001 — candidato
## 2026-12-27
- Migración hs_admin_operations_disabled_candidate instalada en Supabase productivo, **deshabilitada**; hs_admin_writer NOLOGIN, sin credencial ni membresía hs_operator. El único privilegio operativo es EXECUTE de hs_admin.operate. anon, authenticated y hs_admin_reader no pueden ejecutarla.
- QA aislada PostgreSQL 17 sintética: PASS (Actions 52142462845). Prueba login real del rol sintético, guard deshabilitado, reserva/reintento, venta/crédito/certificado simulado, cancelación, acceso directo denegado y ausencia de privilegio persistente. No prueba el core productivo con reservas reales.
- Validación de integración: PASS (Actions 52142598889). Sin merge ni despliegue de este PR.
- Auth: Site URL y única redirección permitida https://www.holyshirt.uy/admin; altas públicas deshabilitadas, confirmación de email permanece activa. Early Access independiente permanece abierto (23 confirmados, 1 pendiente al momento de verificar). No se enviaron correos ni se creó usuario de Auth todavía.
- DROP 001 sigue preparado, cero reservas/ventas. No fotos, fechas o aprobación de apertura.
## Controles
- Reserva: 24 h, talle, control de invitación y correo confirmado durante preapertura.
- Venta: confirma pago $1.390 UYU, emite certificado vía trigger existente y registra $139 de crédito. No manda correos.
- Cancelación: no permite pago confirmado ni reserva vencida; revisión manual.
- La web requiere HS_ADMIN_OPERATIONS_ENABLED=1, credencial independiente, owner UUID y control SQL habilitado; además DROP abierto y ventana activa para reservar. No conceder hs_operator permanentemente.
## Pendiente antes de activar
- Confirmar/provisionar único titular Auth, SMTP y enlace temporal; validar sesión real y TLS de roles lectores/escritores en Vercel; revisar UI móvil y autenticación en producción con ventas cerradas.
- Prueba controlada de integración real de las operaciones (sin ventas reales), rollback y concurrencia. Validar especialmente actor/idempotencia de core, estados de mail y caso de pérdida de respuesta.
- Mantener control de operaciones en false y roles NOLOGIN hasta aprobación de los controles. El admin de consulta puede habilitarse independientemente de las operaciones.

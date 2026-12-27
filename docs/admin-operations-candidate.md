# Admin · operaciones DROP 001 — candidato
Estado: **NO instalar / NO activar** hasta QA PostgreSQL 17 con login real del rol escritor. No modifica el precio ni la operación productiva. El panel es de lectura por defecto; requiere HS_ADMIN_OPERATIONS_ENABLED=1, credencial independiente y control SQL habilitado. No abrir DROP ni enviar comunicaciones para probar.
- Reserva: 24 h, talle, control de invitación y correo confirmado durante preapertura.
- Venta: confirma pago $1.390 UYU, emite certificado vía trigger existente y registra $139 de crédito. No manda correos.
- Cancelación: no permite pago confirmado ni reserva vencida; revisión manual.
- Prueba pendiente: PostgreSQL 17, rol postgres no-superuser con mismos grants; conexión hs_admin_writer, grant transitorio y revocación, rollback, reintentos, concurrencia, acceso directo denegado, ausencia de privilegio persistente. Si PostgreSQL no admite los grants transitorios dentro de SECURITY DEFINER, abandonar este candidato y diseñar un entrypoint mínimo en hs_ops, no ampliar privilegios.
- Activar solo una vez aprobados los resultados; nunca conceder hs_operator de forma permanente. 

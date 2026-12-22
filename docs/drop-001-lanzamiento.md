# HOLY SHIRT / DROP 001 — preparación de lanzamiento

## Decisiones del titular · 2026-12-22
- Precio: 1.390 UYU; edición de 15, sin reposición.
- Envíos únicamente dentro de Montevideo con cargo adicional; retiro coordinado. No publicar una tarifa o dirección de retiro sin confirmación.
- Remera blanca, oversize, 100% algodón. Gramaje: no publicar por ahora.
- Certificado digital de autenticidad mediante código/NFC, sin PIN ni datos del comprador.
- Early Access: 24 horas de exclusividad para suscriptores elegibles, antes del lanzamiento público. No equivale a una reserva ni garantiza una unidad.

## Plan propuesto (pendiente de implementación)
1. T−3 días: revelar fotografías reales; T−1 día: anunciar fecha y hora sin abrir ventas.
2. T0: habilitar acceso privado de 24 horas para los suscriptores confirmados y elegibles. Enviar invitaciones solo con consentimiento vigente, respetar bajas y plazo de conservación. No enviar nada hasta autorización del titular.
3. Separar el control de acceso del inventario: tokens aleatorios de alcance DROP 001, guardados como digest, vencimiento y verificación del lado servidor. No poner el correo en URL; no confiar en ocultar un enlace o botón. Proteger rutas y API de catálogo/detalle; confirmar en WhatsApp que quien solicita reserva posee acceso elegible durante la ventana. No reservar por abrir el enlace.
4. T+24 horas: abrir el catálogo general solo si el titular autoriza y quedan unidades; si se agotan, mostrar el estado de edición agotada sin restock.
5. Inventario y venta por Supabase hasta una segunda etapa: reserva de 24 horas, confirmación de pago y emisión NFC según flujo existente.

## Pendiente antes de activar
- Fotografías reales aprobadas, costo de envío, modalidad de retiro y fecha/hora exacta.
- Verificar guía de talles existente contra prendas.
- Construir y probar acceso privado incluyendo bypass, expiración, bajas, enlaces reenviados, API, inventario y cierre. No activar flags ni enviar campañas en este PR.

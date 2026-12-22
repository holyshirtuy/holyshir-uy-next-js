# Inventario y certificados digitales / candidato

El inventario continúa en el modelo comercial existente (`hs_data` y `hs_ops.apply`).
No se modifica el contrato de reserva ni se utiliza `public.products.sizes` como stock restante.
El catálogo selecciona el transporte privado PostgreSQL de snapshot V2 mediante `HS_SNAPSHOT_TARGET`
(staging o production) y `HS_SNAPSHOT_ENABLED=1`. Si falta una configuración válida o la fuente
no responde, la disponibilidad queda desconocida. La apertura del catálogo sigue siendo una operación separada.

## Operación

El operador autorizado utiliza las funciones existentes con un UUID de idempotencia nuevo por operación.
Conservar ese mismo UUID si una respuesta se pierde. Ejemplo conceptual, con identificadores reales
obtenidos por el operador de la base privada:

```sql
select hs_ops.apply(:operation_key, 'hold', :drop_id, :product_id, :size);
select hs_ops.apply(:sale_key, 'sell', :drop_id, p_allocation => :allocation_id);
select hs_ops.certificate_for_sale(:allocation_id);
```

Una venta válida emite automáticamente un certificado en la misma transacción. Si falla la emisión,
también falla la venta. La reserva vence a las 24 horas; la venta tardía continúa requiriendo revisión
manual. La revocación del certificado por el director no reabre una venta ni libera inventario.
El código se entrega privadamente al comprador: la aplicación admite el enlace de entrega
`https://www.holyshirt.uy/certificado#code=HS-001-7KMF-9X2Q-W8TR` (ejemplo ficticio).
El código contiene el número de drop y doce caracteres aleatorios base32, sin 0, 1, I u O.
Grabar individualmente ese enlace como registro NDEF URI en la etiqueta NFC de la carta,
verificar que coincida con el código impreso y, tras la prueba, bloquear la escritura.
El fragmento se lee en el navegador, se retira de la barra de direcciones y verifica automáticamente.
La consulta manual usa el mismo código. Una etiqueta NFC convencional puede copiarse; no es prueba
criptográfica de autenticidad física.
No se envía el código en la URL de las solicitudes HTTP y no se recopilan métricas de Analytics
sobre la página del certificado. El código no requiere PIN. En ensayos privados usar el dominio
exacto del Preview en vez del dominio público y solo códigos sintéticos. No publicar ni compartir
códigos reales ajenos; el certificado verifica el registro de edición, no prueba posesión física. La pieza se numera en el registro digital, por orden
de ventas confirmadas, sin numeración física. Los datos de edición, colección, nombre y talle quedan
fotografiados al emitir. No se recopilan datos de compradores en el certificado.

La tabla histórica `public.certificates` queda fuera del nuevo flujo: revisar su fila existente
antes de considerar una migración. El nuevo verificador solo admite el formato de marca HS-DDD-XXXX-XXXX-XXXX, nunca los códigos/PIN históricos.
Para instalaciones existentes, ejecutar `nfc-v2.sql` dentro de una transacción únicamente si no existen
certificados emitidos; si ya existen, la migración se detiene sin cambiarlos.

## Ensayo

En el Supabase sintético ya preparado, comprobar su identidad, ejecutar BEGIN, `install.sql`,
`test.sql` y ROLLBACK (si el modelo ya está instalado, usar `nfc-v2.sql` en vez de `install.sql`) en una sola solicitud. Los fixtures no deben persistir. La instalación
es una operación transaccional independiente, sin ejecutar test.sql.

El formulario se habilita únicamente cuando `HS_CERTIFICATE_LOOKUP_ENABLED=1` y la configuración
de servidor es válida; en modo prelaunch sigue cerrado. Se requiere un login exclusivo
(`hs_certificate_preview` o `hs_certificate_app`) con una membresía heredada de `hs_certificate_reader`,
sin permisos directos sobre tablas. Configurar host, usuario, contraseña y CA del proyecto correspondiente
en `HS_CERTIFICATE_DB_HOST`, `HS_CERTIFICATE_DB_USER`, `HS_CERTIFICATE_DB_PASSWORD`,
`HS_CERTIFICATE_DB_CA` y un secreto aleatorio de 32 bytes en hexadecimal para
`HS_CERTIFICATE_ORIGIN_HMAC`. La API usa únicamente el encabezado de origen de Vercel, no toma
la IP de un campo del usuario. No almacenar códigos/PIN ni IP en logs. La función aplica un presupuesto
atómico global de 300, 20 por origen y 10 por código por minuto y conserva solo claves derivadas.
Antes de abrir, probar el encabezado en el despliegue protegido, concurrencia, TLS, quotas y el
borrado periódico de los contadores de ventanas antiguas (la consulta los limpia al admitir tráfico).
Mantener las credenciales deshabilitadas hasta terminar la verificación y revisar los avisos aplicables.

Para producción todavía debe promoverse el modelo comercial base desde el ensayo aprobado,
comprobar las ACL y el snapshot con datos reales, registrar la edición y sus cupos definitivos,
habilitar los roles restringidos, completar fotos y comprobar el proceso de venta.
No instalar sobre ventas históricas sin conciliación; el script rechaza ese escenario.

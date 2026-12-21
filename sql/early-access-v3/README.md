# Early Access V3 en Preview

El flujo de registro, correo, confirmación y baja está disponible en código bajo una configuración de Preview. La ruta de alta requiere Turnstile válido, la versión V3 del consentimiento y un único buzón de ensayo configurado. El alta no reserva prendas. El proveedor recibe como máximo un envío por alta nueva, sin reintento automático. Una respuesta HTTP 202 es deliberadamente neutra. El registro público V3 queda cerrado.

## Preparar un ensayo aislado

1. Identificar el proyecto Supabase sintético y usar una credencial exclusiva para el rol `hs_early_access_v3_preview`. Ejecutar en orden `candidate.sql`, `preview-consume.sql` y `preview-signup.sql`. El presupuesto queda cerrado inicialmente. Validar que el rol no hereda permisos sobre otras tablas o esquemas; no usar credenciales administrativas en Vercel.
2. Usar Vercel Authentication y variables de alcance Preview para la rama `codex/holyshirt-integracion`. Configurar `HS_PRELAUNCH_MODE=1` y `HS_EARLY_ACCESS_V3_PREVIEW=1`. El código verifica que `VERCEL_GIT_COMMIT_REF` corresponda a esa rama y que `VERCEL_BRANCH_URL` sea el alias protegido `holyshir-uy-next-js-git-codex-holyshirt-integracion-holy-shirt.vercel.app`. Entrar por ese alias para usar el formulario y los enlaces. Usar `HS_EARLY_ACCESS_V3_STAGING_DB_HOST`, `HS_EARLY_ACCESS_V3_STAGING_DB_USER` y `HS_EARLY_ACCESS_V3_STAGING_DB_PASSWORD` únicamente para el staging fijado en la ruta. En conexión directa el usuario es el rol. Por Supavisor usar el host de sesión indicado en el panel y añadir la referencia del proyecto al usuario. Configurar `HS_EARLY_ACCESS_V3_STAGING_DB_CA` con el certificado raíz oficial de Supabase en formato PEM. El código verifica la cadena TLS y el hostname.
3. Configurar un widget Turnstile para el alias protegido de la rama. Guardar la clave pública en `HS_EARLY_ACCESS_V3_TURNSTILE_SITE_KEY` y el secreto de verificación en `HS_EARLY_ACCESS_V3_TURNSTILE_SECRET`. Guardar la clave transaccional de Brevo en `HS_EARLY_ACCESS_V3_BREVO_KEY` y el buzón autorizado en `HS_EARLY_ACCESS_V3_TEST_EMAIL`. El correo se envía como texto plano porque la prueba anterior detectó reescritura de los enlaces del HTML. En un envío autorizado, comprobar que el mensaje recibido conserva los dos enlaces directos.
4. Validar el coste y los permisos del Preview, habilitar el presupuesto sintético para el ensayo, realizar un solo alta desde el buzón de prueba y verificar los dos enlaces y la baja idempotente. Volver a cerrar el presupuesto al terminar. Conservar resultados sin correos, claves ni tokens. La base impone un límite acumulado de diez altas nuevas y deduplica por dirección. No hay recuperación automática de envíos de resultado incierto, reenvío ni reinscripción.

## Pruebas locales

`node --test lib/early-access-v3.test.mjs lib/early-access-turnstile-draft.test.mjs lib/early-access-confirmation-email-draft.test.mjs`

`node scripts/test-early-access-v3-postgres.mjs /ruta/absoluta/a/postgresql-17/bin` crea y elimina una instancia local en loopback con autenticación SCRAM, ejecuta el SQL y verifica concurrencia, confirmación, baja y permisos con proveedores simulados.

La apertura pública requiere una política de privacidad completa, un plan de alojamiento que permita este uso y la validación del flujo real. Las páginas eliminan el fragmento del navegador y solo modifican el estado tras un POST explícito.

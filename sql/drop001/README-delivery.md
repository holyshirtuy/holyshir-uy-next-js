# DROP 001 — private communications (23 Dec 2026)

## Approved channels
- Private opening: individual email for people confirmed in Early Access when the 24-hour window begins. No reservation guaranteed. Brevo plaintext, no tracking consent, private fragment.
- SECOND CHANCE: individual email after DROP 001 has closed, all sales are reconciled, rewards finalized, and issuance expressly enabled. 15% on DROP 002 apparel, single-use, valid until DROP 002 closes or sells out.
- FOUNDING MEMBER: WhatsApp only, manual. On confirmed sale tell customer their total credit (10% of apparel spend); communicate final code privately after reconciliation and issuance. No surplus retained. No emails for purchase confirmations or certificates. Certificates remain digital on web.

## Production state
The migration `private-delivery-v1.sql` has already been applied to production. Do not reapply. Both delivery switches are false, mailer role NOLOGIN, no credentials, no invitations/codes/deliveries. No automatic timer or scheduled batch.
The script can claim only one eligible recipient at a time, with a new token or code and a separate unsubscribe token; stores hashes only. A claim is retained if provider outcome is unclear; never retry automatically. Data are removed from delivery ledger on unsubscribe. A provider acceptance is not proof of inbox delivery. The recipient may unsubscribe in the narrow interval after last eligibility check but before API acceptance; no subsequent mail should be claimed.
The original unsubscribe link still works; additional links require the amended production web handler deployed and verified. Do not enable delivery before that.

## Release gate
1. Finish CI; review and deploy only approved candidate. Confirm actual unsubscribe route handles original and additional links, on designated synthetic/authorized recipient, without changing any real subscriber.
2. Finalize approval of real photos, product, security, TLS, private catalog, date and public opening. Use a narrow mailer credential (not postgres/service_role), kept off Git and not in client environment; direct host pinned to production, official TLS CA. Set login only when authorized. Provision service key for Brevo via authorized secure mechanism. No secret or recipient output in Git, console, chat or persistent files.
3. Before running mailer, owner explicitly approves exact kind and count. Invite flag only during preopening; confirmed cutoff is start of preopening; later confirmations do not join that opening automatically. Disable at public opening. Discount flag only after closed, reconciled, finalized and issuance enabled; confirm target DROP 002 rules, redemption and terms before issuance. Both flags are separate and off by default.
4. Operator runs from trusted private terminal with environment `HS_DROP001_DELIVERY_DB_HOST`, `HS_DROP001_DELIVERY_DB_PASSWORD`, `HS_DROP001_DELIVERY_DB_CA`, `HS_DROP001_DELIVERY_BREVO_KEY`, `HS_DROP001_DELIVERY_SEND=YES`. Command: `node scripts/drop001-delivery.mjs --send invite COUNT` or `--send discount COUNT`. Max 100 per invocation. No automatic retries; stop on uncertain. Verify Brevo dashboard for ambiguous outcomes, do not reissue codes without reconciliation.
5. Close switches and remove login or credential after authorized run; review aggregate counts only. Use `node scripts/drop001-delivery.mjs --test` for mock-only test, which never connects externally.
6. WhatsApp notices after verified payment: “Gracias por formar parte de DROP 001. Acumulaste $[CRÉDITO] UYU para DROP 002, equivalente al 10% del importe de tus prendas. Te comunicaremos tu código al cierre de la edición. Un solo uso, hasta el cierre o agotamiento de DROP 002; el sobrante no se conserva.” After issuing the final code send in existing verified conversation. No automatic WhatsApp delivery, no phone copy into rewards tables.
7. Reissue/exceptions handling and transactional redemption remain a pre-issuance gate. No certificate or purchase confirmation email in this version.

## Aggregate check (owner SQL Editor)
```sql
select * from hs_rewards.delivery_control;
select kind,state,count(*) from hs_rewards.mail_delivery group by kind,state;
select kind,status,count(*) from hs_rewards.coupon group by kind,status;
```

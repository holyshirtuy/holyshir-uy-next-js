import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomBytes, randomUUID } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { isAbsolute, join } from 'node:path'
import { Pool } from 'pg'
import ts from 'typescript'

const binaries = process.argv[2]
if (!binaries || !isAbsolute(binaries)) throw Error('Pass the absolute PostgreSQL 16+ bin directory')
const require = createRequire(import.meta.url)
const modules = new Map()
function load(name) {
 if (modules.has(name)) return modules.get(name)
 const source = readFileSync(new URL('../lib/' + name + '.ts', import.meta.url), 'utf8')
 const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
 })
 const module = { exports: {} }
 new Function('exports', 'module', 'require', outputText)(
  module.exports, module, path => path.startsWith('./') ? load(path.slice(2)) : require(path),
 )
 modules.set(name, module.exports)
 return module.exports
}

const {
 brevoConfirmationMailer, createV3Handler, createV3Service,
 postgresPreviewSubscriberRepository, postgresProductionSubscriberRepository, postgresSubscriberRepository, tokenDigest,
} = load('early-access-v3')
const { createTurnstileVerifier } = load('early-access-turnstile-draft')
const port = await new Promise((resolve, reject) => {
 const socket = createServer()
 socket.once('error', reject)
 socket.listen(0, '127.0.0.1', () => {
  const selected = socket.address().port
  socket.close(error => error ? reject(error) : resolve(selected))
 })
})
const password = randomBytes(32).toString('hex')
const temp = mkdtempSync(join(tmpdir(), 'hs-ea-pg-'))
const data = join(temp, 'db')
const run = (name, args) => execFileSync(join(binaries, name), args, { stdio: 'pipe' })
let started = false
let admin
let app
let installer
try {
 const version = run('postgres', ['--version']).toString().match(/PostgreSQL\) (\d+)\./)?.[1]
 assert.ok(Number(version) >= 16, 'PostgreSQL 16 or newer is required')
 const passwordFile = join(temp, 'password')
 writeFileSync(passwordFile, password + '\n', { mode: 0o600 })
 run('initdb', ['-D', data, '-U', 'hs_test_admin', '-A', 'scram-sha-256', '--pwfile', passwordFile, '--no-locale', '--encoding=UTF8'])
 rmSync(passwordFile)
 try { run('pg_ctl', ['-D', data, '-l', join(temp, 'server.log'), '-w', '-o',
  "-h 127.0.0.1 -p " + port + " -c unix_socket_directories=", 'start']) }
 catch (error) { console.error(readFileSync(join(temp, 'server.log'), 'utf8')); throw error }
 started = true
 const connection = { host: '127.0.0.1', port, password, database: 'postgres', ssl: false }
 admin = new Pool({ ...connection, user: 'hs_test_admin', max: 1 })
 await admin.query("create role anon; create role authenticated; create role service_role; create role hs_early_access_v3_preview login password '" + password + "'")
 for (const name of ['candidate','test','preview-consume','preview-signup']) {
  await admin.query(readFileSync(new URL('../sql/early-access-v3/' + name + '.sql', import.meta.url), 'utf8'))
 }
 app = new Pool({ ...connection, user: 'hs_early_access_v3_preview', max: 12 })
 await assert.rejects(app.query('select email from hs_early_access_v3.subscribers'), { code: '42501' })
 await assert.rejects(app.query('update hs_early_access_v3.budget set enabled=true'), { code: '42501' })
 const anon = await admin.connect()
 try {
  await anon.query('set role anon')
  await assert.rejects(anon.query("select hs_early_access_v3.claim_preview(null,null,null,null,null)"), { code: '42501' })
 } finally {
  await anon.query('reset role')
  anon.release()
 }

 const origin = 'https://holyshirt-test.vercel.app'
 const input = { email: 'test@example.invalid', locale: 'es', consent: true, consentVersion: 'holy-shirt-news-email-v3' }
 const sent = []
 const send = brevoConfirmationMailer('synthetic-mail-key', async (url, options) => {
  assert.equal(url, 'https://api.brevo.com/v3/smtp/email')
  sent.push(JSON.parse(options.body))
  return Response.json({ messageId: '<synthetic@example.invalid>' }, { status: 201 })
 }, origin)
 const verify = createTurnstileVerifier()
 const registrationHandler = createV3Handler(
  createV3Service(postgresPreviewSubscriberRepository(app, input.email), send), origin,
  token => verify({ secret: 'synthetic-siteverify-key', hostname: new URL(origin).hostname }, token,
   async (_url, options) => Response.json({
    success: JSON.parse(options.body).response.startsWith('valid-'),
    hostname: new URL(origin).hostname,
    action: 'early_access',
    challenge_ts: new Date().toISOString(),
   })),
 )
 const linkRepository = postgresSubscriberRepository(app)
 const linkHandler = createV3Handler({
  async register() { throw Error('Link route cannot register a subscriber') },
  consume: linkRepository.consume,
 }, origin)
 const post = (body, action) => {
  const handler = action === 'register' ? registrationHandler : linkHandler
  return handler(new Request(origin, {
   method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify(body),
  }), action)
 }
 assert.equal((await post({ ...input, turnstileToken: 'valid-closed' }, 'register')).status, 202)
 assert.equal(sent.length, 0)
 await admin.query('update hs_early_access_v3.budget set enabled=true')
 assert.equal((await post({ ...input, turnstileToken: 'invalid' }, 'register')).status, 400)
 assert.equal((await post({ ...input, email: 'other@example.invalid', turnstileToken: 'valid-other' }, 'register')).status, 202)
 const responses = await Promise.all(Array.from({ length: 12 }, (_, i) =>
  post({ ...input, turnstileToken: 'valid-concurrent-' + i }, 'register')))
 assert.ok(responses.every(response => response.status === 202))
 assert.equal(sent.length, 1)
 assert.equal(Object.hasOwn(sent[0], 'htmlContent'), false)
 const [confirm, withdraw] = [...sent[0].textContent.matchAll(/#t=([A-Za-z0-9_-]{43})/g)].map(match => match[1])
 assert.notEqual(confirm, withdraw)
 assert.equal((await post({ token: withdraw }, 'confirm')).status, 202)
 assert.equal((await admin.query('select confirmed_at from hs_early_access_v3.subscribers')).rows[0].confirmed_at, null)
 assert.equal((await post({ token: confirm }, 'confirm')).status, 202)
 const snapshot = async () => (await admin.query(
  'select confirmed_at, withdrawn_at, delivery, confirm_digest from hs_early_access_v3.subscribers where email=$1', [input.email],
 )).rows[0]
 const before = await snapshot()
 assert.ok(before.confirmed_at)
 assert.equal(before.delivery, 'accepted')
 assert.equal(before.confirm_digest, tokenDigest('confirm', confirm))
 const repeated = await Promise.all(Array.from({ length: 8 }, () => post({ token: withdraw }, 'unsubscribe')))
 assert.ok(repeated.every(response => response.status === 202))
 const after = await snapshot()
 assert.ok(after.withdrawn_at)
 await post({ token: confirm }, 'confirm')
 await post({ token: withdraw }, 'unsubscribe')
 assert.deepEqual(await snapshot(), after)

 // Exercise the database budget across distinct addresses and independent sessions.
 const claims = await Promise.all(Array.from({ length: 15 }, (_, i) => app.query(
  'select hs_early_access_v3.claim_preview($1,$2,$3,$4,$5) as claimed',
  [randomUUID(), 'fixture-' + i + '@example.invalid', 'en', randomBytes(32).toString('hex'), randomBytes(32).toString('hex')],
 )))
 assert.equal(claims.filter(result => result.rows[0].claimed).length, 9)
 assert.equal((await admin.query('select attempted from hs_early_access_v3.budget')).rows[0].attempted, 10)
 console.log(`PostgreSQL ${version}: concurrent deduplication, provider contracts, confirmation, withdrawal, role isolation and aggregate cap PASS`)

 // Recreate the candidate schema in the disposable database with the production ACL.
 await app.end()
 app = undefined
 await admin.query('drop schema hs_early_access_v3 cascade')
 await admin.query("create role hs_test_installer nosuperuser createrole login password '" + password + "'; grant create on database postgres to hs_test_installer")
 installer = new Pool({ ...connection, user: 'hs_test_installer', max: 1 })
 const migration = ['candidate', 'production', 'delete-on-unsubscribe'].map(name =>
  readFileSync(new URL('../sql/early-access-v3/' + name + '.sql', import.meta.url), 'utf8')
   .replace(/^begin;$/m, '').replace(/^commit;$/m, ''),
 ).join('\n')
 await installer.query('begin;\n' + migration + '\ncommit;')
 const roles = await admin.query("select rolname, rolcanlogin, rolbypassrls from pg_roles where rolname in ('hs_early_access_v3_owner','hs_early_access_v3_prod') order by rolname")
 assert.deepEqual(roles.rows.map(({ rolcanlogin, rolbypassrls }) => [rolcanlogin, rolbypassrls]), [[false, false], [false, false]])
 await admin.query("alter role hs_early_access_v3_prod login password '" + password + "'")
 app = new Pool({ ...connection, user: 'hs_early_access_v3_prod', max: 10 })
 await assert.rejects(app.query('select email from hs_early_access_v3.subscribers'), { code: '42501' })
 await assert.rejects(app.query('select * from hs_early_access_v3.budget'), { code: '42501' })
 await assert.rejects(app.query('update hs_early_access_v3.budget set enabled=true'), { code: '42501' })
 assert.equal((await admin.query("select has_function_privilege('anon','hs_early_access_v3.claim_production(uuid,text,text,text,text)','execute') as allowed")).rows[0].allowed, false)


 // Exercise the actual additional opt-out function with a disposable FK-cascading delivery table.
 await admin.query(`create schema hs_rewards; create table hs_rewards.mail_delivery(
  subscriber_id uuid not null references hs_early_access_v3.subscribers(id) on delete cascade,
  unsubscribe_digest text not null unique)`)
 const deliverySql=readFileSync(new URL('../sql/drop001/private-delivery-v1.sql',import.meta.url),'utf8')
 const aliasSql=deliverySql.match(/create function hs_early_access_v3\.consume_delivery_unsubscribe[\s\S]*?grant execute on function hs_early_access_v3\.consume_delivery_unsubscribe\(text\) to hs_early_access_v3_prod;/)?.[0]
 assert.ok(aliasSql)
 await admin.query(aliasSql)
 await assert.rejects(app.query('select * from hs_rewards.mail_delivery'), {code:'42501'})

 const productionOrigin = 'https://www.holyshirt.uy'
 const productionSent = []
 const productionMailer = brevoConfirmationMailer('synthetic-production-key', async (_url, options) => {
  productionSent.push(JSON.parse(options.body))
  return Response.json({ messageId: '<synthetic-production@example.invalid>' }, { status: 201 })
 }, productionOrigin)
 const productionHandler = createV3Handler(createV3Service(postgresProductionSubscriberRepository(app), productionMailer),
  productionOrigin, token => verify({ secret: 'synthetic-production-siteverify-key', hostname: 'www.holyshirt.uy' }, token,
   async (_url, options) => Response.json({
    success: JSON.parse(options.body).response.startsWith('valid-'),
    hostname: 'www.holyshirt.uy', action: 'early_access', challenge_ts: new Date().toISOString(),
   })), { requireAdult: true })
 const productionPost = (action, body) => productionHandler(new Request(productionOrigin, {
  method: 'POST', headers: { origin: productionOrigin, 'content-type': 'application/json' }, body: JSON.stringify(body),
 }), action)
 let challenge = 0
 const productionRegister = (email, token = 'valid-production-' + ++challenge) =>
  productionPost('register', { ...input, email, adult: true, turnstileToken: token })
 assert.equal((await productionRegister(input.email)).status, 202)
 assert.equal(productionSent.length, 0)
 await admin.query('update hs_early_access_v3.budget set enabled=true, daily_limit=3')
 assert.equal((await productionRegister(input.email, 'invalid')).status, 400)
 const duplicates = await Promise.all(Array.from({ length: 8 }, () => productionRegister(input.email)))
 assert.ok(duplicates.every(response => response.status === 202))
 assert.equal(productionSent.length, 1)
 assert.equal(Object.hasOwn(productionSent[0], 'htmlContent'), false)
 const productionTokens = () => [...productionSent.at(-1).textContent.matchAll(/https:\/\/www\.holyshirt\.uy\/acceso-anticipado\/(?:confirmar|baja)#t=([A-Za-z0-9_-]{43})/g)].map(match => match[1])
 const [oldConfirm, oldWithdrawal] = productionTokens()
 assert.ok(oldConfirm && oldWithdrawal)

 // An unconfirmed, expired signup can be renewed, invalidating the old pair of links.
 await admin.query("update hs_early_access_v3.subscribers set registered_at = statement_timestamp() - interval '25 hours', confirm_expires_at = statement_timestamp() - interval '1 hour'")
 assert.equal((await productionRegister(input.email)).status, 202)
 assert.equal(productionSent.length, 2)
 const [newConfirm, newWithdrawal] = productionTokens()
 assert.notEqual(newConfirm, oldConfirm)
 for (const [action, token] of [['confirm', oldConfirm], ['unsubscribe', oldWithdrawal]]) {
  assert.equal((await productionPost(action, { token })).status, 202)
 }
 const productionSnapshot = async () => (await admin.query(
  'select confirmed_at, withdrawn_at, delivery from hs_early_access_v3.subscribers where email=$1', [input.email],
 )).rows[0]
 assert.deepEqual(await productionSnapshot(), { confirmed_at: null, withdrawn_at: null, delivery: 'accepted' })
 await admin.query('update hs_early_access_v3.budget set enabled=false')
 assert.equal((await productionPost('confirm', { token: newConfirm })).status, 202)
 assert.ok((await productionSnapshot()).confirmed_at)
 assert.equal((await productionPost('unsubscribe', { token: newWithdrawal })).status, 202)
 assert.equal(await productionSnapshot(), undefined)
 assert.equal((await productionPost('unsubscribe', { token: newWithdrawal })).status, 202)
 assert.equal(await productionSnapshot(), undefined)

 // An opt-out can be followed by a fresh voluntary signup, with its own links.
 await admin.query('update hs_early_access_v3.budget set enabled=true')
 assert.equal((await productionRegister(input.email)).status, 202)
 assert.equal(productionSent.length, 3)
 const [freshConfirm, freshWithdrawal] = productionTokens()
 assert.notEqual(freshConfirm, newConfirm)
 assert.notEqual(freshWithdrawal, newWithdrawal)
 assert.equal((await productionPost('unsubscribe', { token: newWithdrawal })).status, 202)
 assert.deepEqual(await productionSnapshot(), { confirmed_at: null, withdrawn_at: null, delivery: 'accepted' })
 const deliveryUnsubscribe=randomBytes(32).toString('base64url')
 await productionPost('confirm',{token:freshConfirm})
 await admin.query('insert into hs_rewards.mail_delivery select id,$1 from hs_early_access_v3.subscribers where email=$2',[tokenDigest('unsubscribe',deliveryUnsubscribe),input.email])
 assert.equal((await productionPost('unsubscribe',{token:deliveryUnsubscribe})).status,202)
 assert.equal(await productionSnapshot(),undefined)
 assert.equal((await admin.query('select count(*)::int n from hs_rewards.mail_delivery')).rows[0].n,0)
 assert.equal((await productionPost('unsubscribe', { token: freshWithdrawal })).status, 202)
 assert.equal(await productionSnapshot(), undefined)
 const burst = await Promise.all(Array.from({ length: 8 }, (_, i) => productionRegister(`test-${i}@example.invalid`)))
 assert.ok(burst.every(response => response.status === 202))
 assert.equal(productionSent.length, 3)
 assert.equal((await admin.query('select attempted from hs_early_access_v3.budget')).rows[0].attempted, 3)
 await admin.query('update hs_early_access_v3.budget set attempt_day = attempt_day - 1')
 assert.equal((await productionRegister('next-day@example.invalid')).status, 202)
 assert.equal(productionSent.length, 4)
 assert.equal((await admin.query('select attempted from hs_early_access_v3.budget')).rows[0].attempted, 1)
 // Test the exact SQL the scheduled job runs without requiring pg_cron in the local database.
 const retentionSql = readFileSync(new URL('../sql/early-access-v3/retention.sql', import.meta.url), 'utf8')
 const cleanup = retentionSql.match(/\$cleanup\$([\s\S]+?)\$cleanup\$/)?.[1]
 assert.ok(cleanup, 'The scheduled cleanup SQL is present')
 await assert.rejects(app.query(cleanup), { code: '42501' })
 const retentionFixtures = [
  { email: 'expired-retention@example.invalid', hours: 720, confirmed: false, withdrawn: false },
  { email: 'recent-retention@example.invalid', hours: 718, confirmed: false, withdrawn: false },
  { email: 'renewed-retention@example.invalid', hours: 1, confirmed: false, withdrawn: false },
  { email: 'confirmed-retention@example.invalid', hours: 800, confirmed: true, withdrawn: false },
  { email: 'withdrawn-retention@example.invalid', hours: 800, confirmed: false, withdrawn: true },
 ]
 for (const fixture of retentionFixtures) {
  await admin.query(`
   insert into hs_early_access_v3.subscribers (
    id, email, locale, consent_version, registered_at, confirmed_at, withdrawn_at,
    confirm_digest, unsubscribe_digest, confirm_expires_at
   )
   select $1, $2, 'es', 'holy-shirt-news-email-v3', request_time,
    case when $3 then request_time end, case when $4 then request_time end,
    $5, $6, request_time + interval '24 hours'
   from (select statement_timestamp() - make_interval(hours => $7) as request_time) as fixture
  `, [
   randomUUID(), fixture.email, fixture.confirmed, fixture.withdrawn,
   randomBytes(32).toString('hex'), randomBytes(32).toString('hex'), fixture.hours,
  ])
 }
 assert.equal((await admin.query(cleanup)).rowCount, 1)
 assert.equal((await admin.query(cleanup)).rowCount, 0)
 const remaining = await admin.query('select email from hs_early_access_v3.subscribers where email = any($1) order by email',
  [retentionFixtures.map(fixture => fixture.email)])
 assert.deepEqual(remaining.rows.map(row => row.email), [
  'confirmed-retention@example.invalid', 'recent-retention@example.invalid',
  'renewed-retention@example.invalid', 'withdrawn-retention@example.invalid',
 ])
 console.log(`PostgreSQL ${version}: pending retention, renewal, legacy withdrawal handling and application access PASS`)
 console.log(`PostgreSQL ${version}: production grants, default closure, double opt-in, immediate withdrawal deletion, fresh signup and daily limit PASS`)
} finally {
 await Promise.all([app?.end(), installer?.end(), admin?.end()])
 // Pool shutdown resolves before the server necessarily observes every TCP close.
 if (started) run('pg_ctl', ['-D', data, '-w', '-m', 'smart', 'stop'])
 rmSync(temp, { recursive: true, force: true })
}

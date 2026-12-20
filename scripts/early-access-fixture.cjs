// CI-only preload. The namespace is independently network-isolated.
const original = globalThis.fetch
const target = 'https://pvjxpuasinftvhscxtrl.supabase.co/rest/v1/rpc/hs_early_access_register_v1'
globalThis.fetch = async function (input, init) {
 const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
 if (url === target) {
  const headers = new Headers(init?.headers)
  if (init?.method !== 'POST' || headers.get('apikey') !== 'sb_publishable_fixture_fixture' || headers.get('x-hs-signup-key') !== 'a'.repeat(64)) throw Error('Unexpected synthetic configuration')
  const body = JSON.parse(init.body)
  if (body.p_email === 'failure@example.invalid') return Response.json(false,{status:503})
  if (body.p_email !== 'signup@example.invalid' || body.p_consent !== true || !['es','en'].includes(body.p_locale)) throw Error('Nonfixture request')
  return Response.json(true)
 }
 return original(input,init)
}

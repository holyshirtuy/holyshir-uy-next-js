import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

const synthetic = process.argv.includes('--synthetic-consultation')
const prelaunchSignup = process.argv.includes('--prelaunch-whatsapp')
const prelaunchEmail = process.argv.includes('--prelaunch-email')
const prelaunch = process.argv.includes('--prelaunch') || prelaunchSignup || prelaunchEmail
const port = synthetic ? '3092' : '3091'
const debugPort = synthetic ? '9223' : '9222'
const site = 'http://127.0.0.1:' + port
const debug = 'http://127.0.0.1:' + debugPort
if (synthetic || prelaunchSignup || prelaunchEmail) {
 assert.equal(process.env.CI, 'true')
 assert.deepEqual(JSON.parse(execFileSync('ip',['-j','link','show'],{encoding:'utf8'})).map(device=>device.ifname), ['lo'], 'Synthetic consultation requires only loopback')
 assert.ok(!process.env.VERCEL)
}
const profile = await mkdtemp(join(tmpdir(), 'hs-preview-'))
const output = 'visual-evidence'
await mkdir(output, { recursive: true })
const server = spawn(process.execPath, [...(prelaunchEmail ? ['--require','./scripts/early-access-fixture.cjs'] : []),'node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', port], {
 env: { PATH: process.env.PATH, HOME: process.env.HOME, NODE_ENV: 'production', NEXT_TELEMETRY_DISABLED: '1', HS_MANUAL_LAUNCH_MODE: synthetic ? 'consultation' : 'preview', HS_CATALOG_RPC_ENABLED: '0', HS_PRELAUNCH_MODE: prelaunch ? '1' : '0', HS_EARLY_ACCESS_MODE: prelaunchEmail ? 'email' : prelaunchSignup ? 'whatsapp' : 'off', ...(prelaunchEmail ? {HS_EARLY_ACCESS_TARGET:'staging',HS_EARLY_ACCESS_SITE_ORIGIN:site,HS_EARLY_ACCESS_PUBLISHABLE_KEY:'sb_publishable_fixture_fixture',HS_EARLY_ACCESS_WRITE_KEY:'a'.repeat(64),HS_EARLY_ACCESS_PRIVACY_CONTACT:'+59890000000'} : {}), ...(synthetic || prelaunchSignup ? { HS_MANUAL_WHATSAPP_NUMBER: '+59890000000' } : {}) },
 stdio: 'inherit',
})
const chrome = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--disable-background-networking', '--disable-extensions', '--no-first-run', '--no-default-browser-check', '--remote-debugging-address=127.0.0.1', '--remote-debugging-port='+debugPort, '--user-data-dir=' + profile, 'about:blank'], { stdio: ['ignore', 'ignore', 'inherit'] })

async function ready(url) {
 for (let i = 0; i < (url.startsWith(debug) ? 240 : 80); i++) {
  try { const response = await fetch(url, { signal: AbortSignal.timeout(1000) }); if (response.ok) return response } catch {}
  await delay(250)
 }
 throw Error('Servicio local no iniciado: ' + url)
}

class CDP {
 constructor(ws) {
  this.ws = ws; this.seq = 0; this.wait = new Map(); this.events = []
  ws.addEventListener('message', e => {
   const data = JSON.parse(e.data)
   if (data.id && this.wait.has(data.id)) {
    const { resolve, reject } = this.wait.get(data.id)
    this.wait.delete(data.id)
    if (data.error) reject(Error(data.error.message))
    else resolve(data.result)
   } else if(data.method) this.events.push(data)
  })
 }
 async cmd(method, params = {}) {
  const id = ++this.seq
  return new Promise((resolve, reject) => {
   const timeout = setTimeout(() => { this.wait.delete(id); reject(Error('CDP timeout: ' + method)) }, 15000)
   this.wait.set(id, { resolve: v => { clearTimeout(timeout); resolve(v) }, reject: e => { clearTimeout(timeout); reject(e) } })
   this.ws.send(JSON.stringify({ id, method, params }))
  })
 }
 async eval(expression) {
  const result = await this.cmd('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
  if (result.exceptionDetails) throw Error('CDP evaluate: ' + result.exceptionDetails.text)
  return result.result.value
 }
}

async function stop(child) {
 if (child.exitCode !== null || child.signalCode !== null) return
 const ending = once(child, 'exit').catch(()=>{})
 child.kill('SIGTERM')
 await Promise.race([ending, delay(2000)])
 if(child.exitCode === null && child.signalCode === null) { child.kill('SIGKILL'); await ending }
}

async function until(check, description) {
 for (let i = 0; i < 60; i++) {
  try { const result = await check(); if (result) return result } catch {}
  await delay(250)
 }
 throw Error(description)
}

async function checkConsultation(c, version) {
 const path = '/producto/remera-oversize-drop-001'
 const records = []
 for (const variant of [{ locale:'es', width:1440, height:960, theme:'dark', label:'Consultar por WhatsApp' }, { locale:'en', width:390, height:844, theme:'light', label:'Ask on WhatsApp' }]) {
  await c.cmd('Emulation.setDeviceMetricsOverride', { width:variant.width, height:variant.height, deviceScaleFactor:1, mobile:variant.width<500 })
  await c.cmd('Network.setCookie', { name:'hs_theme', value:variant.theme, url:site })
  await c.cmd('Network.setCookie', { name:'hs_locale', value:variant.locale, url:site })
  c.events.length=0
  const nav=await c.cmd('Page.navigate',{url:site+path}); assert.ok(!nav.errorText)
  const disabled=`[...document.querySelectorAll('button')].some(b=>b.disabled&&b.textContent.includes(${JSON.stringify(variant.label)}))&&!document.querySelector('a[href^="https://wa.me/"]')`
  await until(()=>c.eval(`location.href===${JSON.stringify(site+path)}&&document.readyState==='complete'&&(${disabled})`), 'CTA initially disabled '+variant.locale)
  await c.eval(`[...document.images].filter(i=>i.src.includes('/drop-001/qa-synthetic-')).forEach(i=>i.loading='eager')`)
  await until(()=>c.eval(`['a','b'].every(n=>[...document.images].some(i=>i.src.endsWith('/drop-001/qa-synthetic-'+n+'.png')&&i.complete&&i.naturalWidth===32))`), 'Synthetic files decoded '+variant.locale)
  for(const size of ['S','M','L','XL']) {
   const selector=`input[type="radio"][value="${size}"]`
   await until(async()=>{
    const href=await c.eval(`document.querySelector('a[href^="https://wa.me/"]')?.href??null`)
    if(href&&await c.eval(`document.querySelector(${JSON.stringify(selector)})?.checked`))return href
    await c.eval(`document.querySelector(${JSON.stringify(selector)})?.closest('label')?.click()`)
    return null
   }, 'Size interaction '+variant.locale+' '+size)
   const href=await c.eval(`document.querySelector('a[href^="https://wa.me/"]')?.href??null`)
   const url=new URL(href)
   const phrase=variant.locale==='es'?'Hola, me interesa DROP 001 en talle '+size+'. ¿Podemos confirmar disponibilidad, reserva y envío?':'Hi, I’m interested in DROP 001 in size '+size+'. Can we confirm availability, reservation and shipping?'
   assert.equal(url.origin,'https://wa.me'); assert.equal(url.pathname,'/59890000000')
   assert.deepEqual([...url.searchParams.keys()],['text'])
   assert.equal(url.searchParams.get('text'),phrase+'\nhttps://holyshirt.uy'+path)
   records.push({locale:variant.locale,size,linkVerified:true,opened:false})
   console.log('CONSULTATION PASS',variant.locale,size)
  }
  await c.eval(`document.querySelector('a[href="#guia-de-talles"]')?.click()`)
  await until(()=>c.eval(`document.getElementById('guia-de-talles')?.open===true`),'Size guide interaction '+variant.locale)
  assert.equal(await c.eval('document.documentElement.scrollWidth<=innerWidth+1'),true)
  const network=c.events.filter(e=>e.method==='Network.requestWillBeSent').map(e=>new URL(e.params.request.url))
  assert.equal(network.filter(u=>u.protocol.startsWith('http')&&u.origin!==site).length,0)
  assert.equal(network.filter(u=>u.origin===site&&u.pathname.startsWith('/api/')).length,0)
  assert.equal(c.events.filter(e=>e.method==='Runtime.exceptionThrown').length,0)
 }
 // Check server gate on a fresh read after one approved test file disappears.
 await rm('public/drop-001/qa-synthetic-b.png')
 const html=await (await fetch(site+path,{cache:'no-store'})).text()
 assert.doesNotMatch(html,/59890000000|href=["']https:\/\/wa\.me\//i)
 console.log('CONSULTATION BLOCKED WHEN APPROVED FILE MISSING')
 await writeFile(join(output,'consulta-sintetica.json'),JSON.stringify({browser:version.Browser,synthetic:true,records,missingFileBlocked:true,noExternalRequests:true,noMessagesSent:true},null,2))
}

let ws
try {
 await ready(site + '/catalogo')
 const version = await (await ready(debug + '/json/version')).json()
 const tabs = await (await fetch(debug + '/json/list')).json()
 const tab = tabs.find(t => t.type === 'page')
 assert.ok(tab)
 ws = new WebSocket(tab.webSocketDebuggerUrl)
 await new Promise((resolve,reject) => { ws.addEventListener('open',resolve,{once:true}); ws.addEventListener('error',reject,{once:true}) })
 const c = new CDP(ws)
 for (const method of ['Page.enable','Runtime.enable','Network.enable']) await c.cmd(method)
 if (synthetic) {
  await checkConsultation(c,version)
 } else {
 const records=[]
 for(const variant of [{ name:'desktop-oscuro', width:1440, height:960, theme:'dark' },{ name:'mobile-claro', width:390, height:844, theme:'light' }]) {
  await c.cmd('Emulation.setDeviceMetricsOverride', { width:variant.width, height:variant.height, deviceScaleFactor:1, mobile:variant.width<500 })
  await c.cmd('Emulation.setEmulatedMedia', { features:[{name:'prefers-color-scheme',value:variant.theme},{name:'prefers-reduced-motion',value:'reduce'}] })
  await c.cmd('Network.setCookie', { name:'hs_theme', value:variant.theme, url:site })
  await c.cmd('Network.setCookie', { name:'hs_locale', value:'es', url:site })
  for(const [name,path,expected] of (prelaunch ? (prelaunchEmail ? [['early-email-home','/','BE THERE FIRST'],['early-email-access','/acceso-anticipado','BE THERE']] : prelaunchSignup ? [['early-wa-home','/','BE THERE FIRST'],['early-wa-access','/acceso-anticipado','BE THERE']] : [['prelaunch-home','/','BE THERE FIRST'],['prelaunch-access','/acceso-anticipado','BE THERE']]) : [['home','/','DROP 001'],['catalogo','/catalogo','DROP 001'],['detalle','/producto/remera-oversize-drop-001','Consultar por WhatsApp'],['condiciones','/condiciones-de-compra','Condiciones de compra'],['arrepentimiento','/arrepentimiento','Botón de arrepentimiento']])){
   c.events.length=0
   const nav=await c.cmd('Page.navigate',{url:site+path})
   assert.ok(!nav.errorText)
   let metric
   for (let i=0;i<60;i++) {
    await delay(250)
    try {
     metric=await c.eval('({url:location.href,ready:document.readyState,width:innerWidth,doc:document.documentElement.scrollWidth,theme:document.documentElement.dataset.theme,text:document.body.innerText,disabled:[...document.querySelectorAll("button")].some(b=>b.textContent.includes("Consultar por WhatsApp")&&b.disabled)})')
     if(metric.url===site+path && metric.ready==='complete' && metric.text.toLocaleLowerCase('es').includes(expected.toLocaleLowerCase('es'))) break
    } catch {}
   }
   assert.equal(metric.url,site+path)
   assert.equal(metric.theme,variant.theme)
   assert.ok(metric.text.toLocaleLowerCase('es').includes(expected.toLocaleLowerCase('es')), 'texto esperado ausente: ' + name + ' ' + variant.name)
   assert.ok(metric.doc<=metric.width+1, 'desborde horizontal '+name+' '+variant.name+' '+metric.doc+'/'+metric.width)
   if(name==='detalle') assert.equal(metric.disabled,true)
   if(prelaunch) {
    assert.equal(await c.eval("!!document.querySelector('main')&&!document.querySelector('.current-release, a[href=\"/catalogo\"], a[href=\"/colecciones\"]')"),true)
    const href = await c.eval("document.querySelector('a[href^=\"https://wa.me/\"]')?.href??null")
    if(prelaunchSignup) { assert.ok(href); const url=new URL(href); assert.equal(url.pathname,'/59890000000'); assert.match(url.searchParams.get('text'),/quiero recibir/) }
    else if(prelaunchEmail) {
      assert.equal(await c.eval("document.querySelectorAll('form input[type=email]').length===1 && !document.querySelector('form input[type=tel]') && document.querySelector('form button').disabled"),true)
      assert.equal(href,'https://wa.me/59890000000')
    } else { assert.equal(href,null); assert.equal(await c.eval("!!document.querySelector('form')"),false) }
   }
   assert.equal(await c.eval(`(()=>{const a=document.querySelector('.consumer-header-link'); if(!a)return false;const r=a.getBoundingClientRect();return a.textContent==='Botón de arrepentimiento'&&r.width>0&&r.height>=32&&r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth+1&&getComputedStyle(a).visibility==='visible'})()`),true,'Refund link visible on first access')
   await c.eval('document.fonts.ready.then(()=>true)')
   await delay(350)
   const layout=await c.cmd('Page.getLayoutMetrics')
   const css=layout.cssContentSize
   const png=await c.cmd('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:true,clip:{x:0,y:0,width:variant.width,height:Math.ceil(css.height),scale:1}})
   await writeFile(join(output,name+'-'+variant.name+'.png'),Buffer.from(png.data,'base64'))
   if(prelaunchEmail) {
    await c.eval(`(()=>{const i=document.querySelector('form input[type=email]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,'signup@example.invalid');i.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('form input[type=checkbox]').click()})()`)
    await until(()=>c.eval("!document.querySelector('form button').disabled"),'Consent enables CTA')
    await c.eval("document.querySelector('form button').click()")
    await until(()=>c.eval("document.querySelector('.early-result[role=status]')?.textContent.includes('solicitud quedó registrada')"),'Synthetic email confirmation')
   }
   const network=c.events.filter(e=>e.method==='Network.requestWillBeSent').map(e=>new URL(e.params.request.url))
   const api=network.filter(u=>u.origin===site&&u.pathname.startsWith('/api/')).map(u=>u.pathname)
   const external=network.filter(u=>u.protocol.startsWith('http')&&u.origin!==site).map(u=>u.origin)
   const errors=c.events.filter(e=>e.method==='Runtime.exceptionThrown').map(e=>e.params.exceptionDetails.text)
   if(prelaunchEmail) assert.deepEqual(api,['/api/early-access']); else assert.equal(api.length,0,'solicitudes comerciales en vista previa')
   if(prelaunch) assert.equal(external.length,0,'sin solicitudes externas en prelaunch')
   assert.equal(errors.length,0,'excepciones del navegador')
   records.push({variant:variant.name,page:name,viewport:variant.width,width:metric.width,documentWidth:metric.doc,height:Math.ceil(css.height),theme:metric.theme,contactDisabled:name==='detalle'?metric.disabled:null,api,external,errors})
   console.log('VISUAL PASS',name,variant.name)
  }
 }
 await writeFile(join(output,prelaunchEmail?'evidencia-prelaunch-email.json':prelaunchSignup?'evidencia-prelaunch-whatsapp.json':prelaunch?'evidencia-prelaunch.json':'evidencia.json'),JSON.stringify({browser:version.Browser,records},null,2))
 }
} finally {
 ws?.close()
 await Promise.all([stop(chrome),stop(server)])
 await rm(profile,{recursive:true,force:true,maxRetries:10,retryDelay:250}).catch(error => console.warn('Perfil temporal de Chrome: '+error.code))
}

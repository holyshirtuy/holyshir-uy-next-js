import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

const site = 'http://127.0.0.1:3091'
const debug = 'http://127.0.0.1:9222'
const profile = await mkdtemp(join(tmpdir(), 'hs-preview-'))
const output = 'visual-evidence'
await mkdir(output, { recursive: true })
const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', '3091'], {
 env: { PATH: process.env.PATH, HOME: process.env.HOME, NODE_ENV: 'production', NEXT_TELEMETRY_DISABLED: '1', HS_MANUAL_LAUNCH_MODE: 'preview', HS_CATALOG_RPC_ENABLED: '0' },
 stdio: 'inherit',
})
const chrome = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--disable-background-networking', '--disable-extensions', '--no-first-run', '--no-default-browser-check', '--remote-debugging-address=127.0.0.1', '--remote-debugging-port=9222', '--user-data-dir=' + profile, 'about:blank'], { stdio: ['ignore', 'ignore', 'inherit'] })

async function ready(url) {
 for (let i = 0; i < 80; i++) {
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
 const records=[]
 for(const variant of [{ name:'desktop-oscuro', width:1440, height:960, theme:'dark' },{ name:'mobile-claro', width:390, height:844, theme:'light' }]) {
  await c.cmd('Emulation.setDeviceMetricsOverride', { width:variant.width, height:variant.height, deviceScaleFactor:1, mobile:variant.width<500 })
  await c.cmd('Emulation.setEmulatedMedia', { features:[{name:'prefers-color-scheme',value:variant.theme},{name:'prefers-reduced-motion',value:'reduce'}] })
  await c.cmd('Network.setCookie', { name:'hs_theme', value:variant.theme, url:site })
  await c.cmd('Network.setCookie', { name:'hs_locale', value:'es', url:site })
  for(const [name,path,expected] of [['home','/','DROP 001'],['catalogo','/catalogo','DROP 001'],['detalle','/producto/remera-oversize-drop-001','Consultar por WhatsApp']]){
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
   await c.eval('document.fonts.ready.then(()=>true)')
   await delay(350)
   const layout=await c.cmd('Page.getLayoutMetrics')
   const css=layout.cssContentSize
   const png=await c.cmd('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:true,clip:{x:0,y:0,width:variant.width,height:Math.ceil(css.height),scale:1}})
   await writeFile(join(output,name+'-'+variant.name+'.png'),Buffer.from(png.data,'base64'))
   const network=c.events.filter(e=>e.method==='Network.requestWillBeSent').map(e=>new URL(e.params.request.url))
   const api=network.filter(u=>u.origin===site&&u.pathname.startsWith('/api/')).map(u=>u.pathname)
   const external=network.filter(u=>u.protocol.startsWith('http')&&u.origin!==site).map(u=>u.origin)
   const errors=c.events.filter(e=>e.method==='Runtime.exceptionThrown').map(e=>e.params.exceptionDetails.text)
   assert.equal(api.length,0,'solicitudes comerciales en vista previa')
   assert.equal(errors.length,0,'excepciones del navegador')
   records.push({variant:variant.name,page:name,viewport:variant.width,width:metric.width,documentWidth:metric.doc,height:Math.ceil(css.height),theme:metric.theme,contactDisabled:name==='detalle'?metric.disabled:null,api,external,errors})
   console.log('VISUAL PASS',name,variant.name)
  }
 }
 await writeFile(join(output,'evidencia.json'),JSON.stringify({browser:version.Browser,records},null,2))
} finally {
 ws?.close()
 await Promise.all([stop(chrome),stop(server)])
 await rm(profile,{recursive:true,force:true,maxRetries:10,retryDelay:250}).catch(error => console.warn('Perfil temporal de Chrome: '+error.code))
}

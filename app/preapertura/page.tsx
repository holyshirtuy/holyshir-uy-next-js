import { cookies } from 'next/headers'
import { privateAccessCookie, verifyPrivateAccess } from '@/lib/private-preopening'
import { PrivatePreopeningEntry } from '@/components/private-preopening-entry'
import { localeCookie } from '@/lib/site-language'
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const metadata = {title:'DROP 001 / Private Access — HOLY SHIRT',robots:{index:false,follow:false},referrer:'no-referrer'}
export default async function PrivatePreopeningPage() {
 const jar=await cookies()
 const en=jar.get(localeCookie)?.value==='en'
 const access=await verifyPrivateAccess(jar.get(privateAccessCookie)?.value)
 return <main className="mx-auto max-w-6xl px-6 py-16 md:px-12">
   <p className="font-mono text-xs uppercase tracking-widest">HOLY SHIRT / PRIVATE ACCESS</p>
   {!access ? <div className="mt-12 space-y-6"><h1 className="text-5xl font-semibold tracking-tight">DROP 001.</h1><PrivatePreopeningEntry/></div> :
    <section className="mt-12 grid gap-10 md:grid-cols-2">
      <div className="grid grid-cols-1 gap-2">{access.photos.map((url,i)=><img key={url} src={url} alt={en?`DROP 001 view ${i+1}`:`DROP 001 vista ${i+1}`} className="w-full object-cover"/>)}</div>
      <div className="space-y-6 md:sticky md:top-24 md:self-start">
        <h1 className="text-5xl font-semibold tracking-tight">DROP 001.</h1>
        <p className="font-mono text-sm">EDITION OF 15 PIECES / NO RESTOCK</p>
        <p className="text-2xl">$1.290 UYU</p>
        <p>{en?'White oversized tee. 100% cotton.':'Remera blanca oversize. 100% algodón.'}</p>
        <p>{en?'Choose a size to ask about availability. Your invitation does not reserve a piece.':'Elegí un talle para consultar disponibilidad. Tu invitación no reserva una pieza.'}</p>
        <div className="grid grid-cols-4 gap-2">{['S','M','L','XL'].map(size=><a key={size}
          className="border border-current px-3 py-4 text-center font-mono"
          rel="noreferrer" href={`https://wa.me/${access.whatsapp}?text=${encodeURIComponent((en?'DROP 001 inquiry, size ':'Consulta DROP 001, talle ')+size+' / ACCESS '+access.reference)}`}>{size}</a>)}</div>
        <p className="font-mono text-xs">{en?'Your private access reference':'Tu referencia de acceso privado'}: {access.reference}</p>
        <p className="text-sm">{en?'Shipping and availability confirmed by WhatsApp.':'Envío y disponibilidad a confirmar por WhatsApp.'}</p>
      </div>
    </section>}
 </main>
}

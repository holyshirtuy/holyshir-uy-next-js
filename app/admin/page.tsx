import type {Metadata} from 'next'
import {adminConfig} from '@/lib/admin-config'
import {AdminConsole} from './admin-console'
import './admin.css'
export const metadata:Metadata={title:'HOLY SHIRT — Administración',robots:{index:false,follow:false},referrer:'no-referrer'}
export const dynamic='force-dynamic'
export default function AdminPage(){const c=adminConfig();return <AdminConsole config={c?{url:c.url,key:c.key,redirect:c.redirect,operations:process.env.HS_ADMIN_OPERATIONS_ENABLED==='1'&&Boolean(process.env.HS_ADMIN_WRITER_DB_PASSWORD)}:null}/>}

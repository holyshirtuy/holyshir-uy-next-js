import test from 'node:test'
import assert from 'node:assert/strict'
import {writerConfig,verifyWriter} from '../scripts/check-admin-writer-connection.mjs'
test('disabled skips connection',async()=>{assert.equal(await verifyWriter({},()=>{throw Error('unexpected connection')}),false)})
test('fails closed when enabled outside main production',()=>{assert.throws(()=>writerConfig({HS_ADMIN_OPERATIONS_ENABLED:'1',VERCEL:'1',VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'main'}),/unsafe_configuration/)})
test('fails closed with equal writer and reader credentials',()=>{assert.throws(()=>writerConfig({HS_ADMIN_OPERATIONS_ENABLED:'1',HS_ADMIN_ENABLED:'1',VERCEL:'1',VERCEL_ENV:'production',VERCEL_GIT_COMMIT_REF:'main',HS_ADMIN_WRITER_DB_PASSWORD:'synthetic',HS_ADMIN_DB_PASSWORD:'synthetic'}),/unsafe_configuration/)})

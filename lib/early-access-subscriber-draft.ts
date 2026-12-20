// Pure, unwired model for review. No database, network, mail provider or API.
// Actual confirmation/withdrawal must use an atomic database transaction,
// a private privilege boundary and the approved policy (not this test store).
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'

export const PROPOSED_CONSENT_VERSION = 'holy-shirt-news-email-v3'
export const CONFIRMATION_TTL_MS = 24 * 60 * 60 * 1000 // proposal
export const PENDING_REVIEW_MS = 30 * CONFIRMATION_TTL_MS // proposal; no deletion job
export type SubscriberDraft = Readonly<{
 id: string // unique subscription lifecycle ID, never recycle
 email: string
 locale: 'es' | 'en'
 consentVersion: string
 registeredAt: number
 confirmedAt: number | null
 withdrawnAt: number | null
}>
export type SubscriberState = 'pending' | 'active' | 'withdrawn' | 'expired' | 'review'
type Purpose = 'confirm' | 'unsubscribe'
export type ProofDraft = Readonly<{
 subscriberId: string
 purpose: Purpose
 digest: string
 issuedAt: number
 expiresAt: number | null
}>
const time = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0
const idOk = (s: unknown): s is string => typeof s === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(s)
const emailOk = (s: string) => typeof s === 'string' && s === s.trim().toLowerCase() &&
 s.length >= 5 && s.length <= 254 &&
 /^[a-z0-9._%+!-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(s) &&
 s.split('@')[0].length <= 64 && !s.split('@')[0].startsWith('.') &&
 !s.split('@')[0].endsWith('.') && !s.split('@')[0].includes('..')
function structureOk(row: SubscriberDraft, now: number) {
 if (!time(now) || !idOk(row.id) || !emailOk(row.email) || (row.locale !== 'es' && row.locale !== 'en') ||
  !time(row.registeredAt) || row.registeredAt > now) return false
 if (row.confirmedAt !== null && (!time(row.confirmedAt) || row.confirmedAt < row.registeredAt || row.confirmedAt > now)) return false
 if (row.withdrawnAt !== null && (!time(row.withdrawnAt) || row.withdrawnAt < row.registeredAt ||
  row.withdrawnAt > now || (row.confirmedAt !== null && row.withdrawnAt < row.confirmedAt))) return false
 return true
}
export function subscriberState(row: SubscriberDraft, now: number): SubscriberState {
 if (!structureOk(row, now)) return 'review'
 if (row.withdrawnAt !== null) return 'withdrawn'
 if (row.consentVersion !== PROPOSED_CONSENT_VERSION) return 'review'
 if (row.confirmedAt !== null) return 'active'
 if (now - row.registeredAt >= PENDING_REVIEW_MS) return 'expired'
 return 'pending'
}
// "Active" is proposed lifecycle state, not permission to send currently.
// Callers must independently check approved privacy, real consent and mailer.
export function campaignEligible(row: SubscriberDraft, now: number, policyApproved: boolean) {
 return policyApproved === true && subscriberState(row, now) === 'active'
}
export function subscriberCounts(rows: readonly SubscriberDraft[], now: number) {
 const counts: Record<SubscriberState, number> = { pending: 0, active: 0, withdrawn: 0, expired: 0, review: 0 }
 for (const row of rows) counts[subscriberState(row, now)]++
 return counts
}
function validToken(token: unknown): token is string {
 return typeof token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(token) &&
  Buffer.from(token, 'base64url').length === 32 &&
  Buffer.from(token, 'base64url').toString('base64url') === token
}
// Domain separator distinguishes a confirm token from a withdrawal proof.
function digest(purpose: Purpose, token: string) {
 return createHash('sha256').update('holy-shirt/subscriber/v1/' + purpose + '\0' + token, 'utf8').digest('hex')
}
function mint(row: SubscriberDraft, purpose: Purpose, now: number, expiresAt: number | null) {
 const token = randomBytes(32).toString('base64url')
 return {
  token, // transient, delivered to mailbox only; never put in DB or log
  proof: Object.freeze({ subscriberId: row.id, purpose, digest: digest(purpose, token), issuedAt: now, expiresAt }),
 }
}
export function issueConfirmation(row: SubscriberDraft, now: number) {
 if (subscriberState(row, now) !== 'pending' || !time(now + CONFIRMATION_TTL_MS)) return null
 // Future DB: at most one live proof; rotation/resend atomic, bounded and audited.
 return mint(row, 'confirm', now, Math.min(now + CONFIRMATION_TTL_MS, row.registeredAt + PENDING_REVIEW_MS))
}
function matches(row: SubscriberDraft, proof: ProofDraft, token: unknown, now: number, purpose: Purpose) {
 if (!structureOk(row, now) || !validToken(token) || proof.purpose !== purpose ||
  proof.subscriberId !== row.id || !time(proof.issuedAt) ||
  proof.issuedAt < row.registeredAt || proof.issuedAt > now ||
  typeof proof.digest !== 'string' || !/^[0-9a-f]{64}$/.test(proof.digest)) return false
 if (purpose === 'confirm') {
  if (!time(proof.expiresAt) || proof.expiresAt <= proof.issuedAt ||
   proof.expiresAt > proof.issuedAt + CONFIRMATION_TTL_MS || now >= proof.expiresAt) return false
 } else if (proof.expiresAt !== null || row.confirmedAt === null || proof.issuedAt < row.confirmedAt) return false
 return timingSafeEqual(Buffer.from(proof.digest, 'hex'), Buffer.from(digest(purpose, token), 'hex'))
}
// Must consume proof + update with a conditional SQL transaction (one winner).
// Never invoke from a GET/link scanner, only an explicit POST action.
export function confirmSubscriber(row: SubscriberDraft, proof: ProofDraft, token: unknown, now: number): SubscriberDraft | null {
 if (subscriberState(row, now) !== 'pending' || !matches(row, proof, token, now, 'confirm')) return null
 return Object.freeze({ ...row, confirmedAt: now })
}
// Per-message proof can remain valid through the lifetime of this subscription.
// Persist only its digest; older messages retain working links until withdrawal.
export function issueUnsubscribe(row: SubscriberDraft, now: number) {
 if (subscriberState(row, now) !== 'active') return null
 return mint(row, 'unsubscribe', now, null)
}
export function unsubscribeSubscriber(row: SubscriberDraft, proof: ProofDraft, token: unknown, now: number): SubscriberDraft | null {
 if (row.withdrawnAt !== null || !matches(row, proof, token, now, 'unsubscribe')) return null
 return Object.freeze({ ...row, withdrawnAt: now })
}
// Internal operation AFTER independently verifying ownership of mailbox.
// No public API nor admin access implemented. Pending & legacy can withdraw.
export function withdrawVerifiedSubscriber(row: SubscriberDraft, now: number): SubscriberDraft | null {
 if (!structureOk(row, now) || row.withdrawnAt !== null) return null
 return Object.freeze({ ...row, withdrawnAt: now })
}

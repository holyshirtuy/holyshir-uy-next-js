const pattern = /^HS-[0-9]{3}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$/
export function normalizeCertificateCode(code: string): string | null {
  const normalized = code.trim().toUpperCase()
  return pattern.test(normalized) ? normalized : null
}
export function certificateCodeFromHash(hash: string): string | null {
  if (!hash.startsWith('#code=')) return null
  const raw = hash.slice(6)
  return raw.length === 21 && raw === raw.trim() ? normalizeCertificateCode(raw) : null
}
export function certificateLink(code: string): string | null {
  const normalized = normalizeCertificateCode(code)
  return normalized ? `https://www.holyshirt.uy/certificado#code=${normalized}` : null
}

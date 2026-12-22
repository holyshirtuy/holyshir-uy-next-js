/** The code stays in the fragment, never in a request URL. */
export function certificateCodeFromHash(hash: string): string | null {
  const match = /^#code=(HS-[0-9a-f]{32})$/i.exec(hash)
  return match ? match[1].toUpperCase() : null
}

export function certificateLink(code: string): string | null {
  const normalized = code.trim().toUpperCase()
  return /^HS-[0-9A-F]{32}$/.test(normalized)
    ? `https://www.holyshirt.uy/certificado#code=${normalized}` : null
}

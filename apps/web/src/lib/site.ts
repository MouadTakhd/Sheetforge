/** Public origin used for canonical URLs, Open Graph and JSON-LD. */
export const SITE_URL = (import.meta.env.VITE_SITE_URL as string | undefined)?.replace(/\/$/, '') ?? 'https://sheetforge-kohl.vercel.app'

/** Meta for pages behind the login: titled, but kept out of search results. */
export function privateHead(title: string) {
  return {
    meta: [{ title: `${title} | SheetForge` }, { name: 'robots', content: 'noindex, nofollow' }],
  }
}

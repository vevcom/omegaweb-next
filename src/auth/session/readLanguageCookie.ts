import '@ow-server-only'
import { isLanguage, languageCookie } from '@/lib/languages'
import { cookies } from 'next/headers'
import type { Language } from '@/lib/languages'

/**
 * `Accept-Language` is not read, so that an address answers everyone who has chosen nothing alike, a search engine too.
 */
export async function readLanguageCookie(): Promise<Language | undefined> {
    const chosen = (await cookies()).get(languageCookie)?.value
    return isLanguage(chosen) ? chosen : undefined
}

import '@ow-server-only'
import { defaultLanguage, isLanguage, languageCookie, textPicker } from '@/lib/languages'
import { cookies } from 'next/headers'
import type { Language, PickText } from '@/lib/languages'
import type { NextRequest } from 'next/server'

/**
 * `Accept-Language` is not read, so that an address answers everyone who has chosen nothing alike, a search engine too.
 */
export async function readLanguageCookie(): Promise<Language | undefined> {
    return languageOf(await cookies())
}

/** For a route that answers a visitor in plain text, with no page and no session to ask. */
export function pickTextOfRequest(request: NextRequest): PickText {
    return textPicker(languageOf(request.cookies) ?? defaultLanguage)
}

function languageOf(cookiesOfVisitor: Pick<NextRequest['cookies'], 'get'>): Language | undefined {
    const chosen = cookiesOfVisitor.get(languageCookie)?.value
    return isLanguage(chosen) ? chosen : undefined
}

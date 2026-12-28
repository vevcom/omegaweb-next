'use client'
import { defaultLanguage, textPicker } from '@/lib/languages'
import { createContext, useContext, useMemo } from 'react'
import type { Language, PickText } from '@/lib/languages'
import type { ReactNode } from 'react'

const LanguageContext = createContext<Language>(defaultLanguage)

/**
 * The language the server rendered in, for the client components to be in the same. The root layout places one, and so do
 * `serverPage` and `serverLayout`, since a link followed renders the page anew and not the layouts it shares with the last.
 */
export default function LanguageProvider({ language, children }: { language: Language, children: ReactNode }) {
    return <LanguageContext.Provider value={language}>{children}</LanguageContext.Provider>
}

/**
 * What `#pickText` is everywhere but in a server component, where `pickTextOfRender.ts` is. It is the same function for
 * as long as the language is, so what depends on it does not run again at each render.
 */
export function usePickText(): PickText {
    const language = useContext(LanguageContext)
    return useMemo(() => textPicker(language), [language])
}

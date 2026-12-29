'use client'
import { defaultLanguage, textPicker } from '@/lib/languages'
import { createContext, useContext } from 'react'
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

export function useLanguage(): Language {
    return useContext(LanguageContext)
}

/** What `#pickText` is everywhere but in a server component, where `pickTextOfRender.ts` is. */
export function usePickText(): PickText {
    return textPicker(useLanguage())
}

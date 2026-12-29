'use client'
import { usePickText } from '#pickText'
import type { LanguageText } from '@/lib/languages'

/** A heading among the fields of a form. */
export default function FormHeading({ children }: { children: LanguageText }) {
    return <h3>{usePickText()(children)}</h3>
}

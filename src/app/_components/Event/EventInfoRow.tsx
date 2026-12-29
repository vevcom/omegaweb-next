import { usePickText } from '#pickText'
import type { LanguageText } from '@/lib/languages'
import type { ReactNode } from 'react'

/** A label and its value, as one row of a section of the event page. */
export default function EventInfoRow({ label, children }: { label: LanguageText, children: ReactNode }) {
    const pickText = usePickText()

    return <p className="m-0 flex justify-between gap-4 text-m">
        <span className="text-base-content/80">{pickText(label)}</span>
        <span className="text-right tabular-nums">{children}</span>
    </p>
}

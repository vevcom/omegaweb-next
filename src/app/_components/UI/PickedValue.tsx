import { usePickText } from '#pickText'
import type { LanguageText } from '@/lib/languages'
import type { ReactNode } from 'react'

type PropTypes = {
    label: LanguageText,
    /** What is picked, or null for nothing. */
    value: LanguageText | null,
    /** What is shown while nothing is picked. */
    empty: LanguageText,
    /** Marks that something must be picked. */
    missing?: boolean,
    /** What is done with the value from here, such as the buttons that change it. */
    children?: ReactNode,
}

/** A value picked in a list elsewhere, as a field of a form shows it. */
export default function PickedValue({ label, value, empty, missing = false, children }: PropTypes) {
    const pickText = usePickText()

    return (
        <div
            className={`
                flex flex-col gap-1 w-full py-2 px-4 border-2 rounded-inner bg-base-200
                ${missing ? 'border-[color-mix(in_srgb,var(--color-warning),transparent_60%)]' : 'border-transparent'}
            `}
        >
            <span className="text-[length:calc(var(--text-s)*0.85)] text-base-content/80">{pickText(label)}</span>
            <span className={`
                text-m leading-[calc(var(--text-m)*1.25)] truncate
                ${value ? 'text-base-content' : 'text-base-content/80 italic'}
            `}>{pickText(value ?? empty)}</span>
            {children}
        </div>
    )
}

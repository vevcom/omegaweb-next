import { buttonClassName } from './buttonClassName'
import { usePickText } from '#pickText'
import type { ButtonLooks } from './buttonClassName'
import type { LanguageNode, LanguageText, WithLanguageTexts } from '@/lib/languages'
import type { ButtonHTMLAttributes, Ref } from 'react'

export type PropTypes = WithLanguageTexts<ButtonHTMLAttributes<HTMLButtonElement>> & ButtonLooks & {
    children: LanguageNode,
    ref?: Ref<HTMLButtonElement>,
} & (
    // An icon says nothing to a screen reader, so a button of one alone must be named.
    | { variant: 'icon', 'aria-label': LanguageText }
    | { variant?: 'filled' | 'text' }
)

export default function Button({
    color,
    variant,
    size,
    children,
    title,
    'aria-label': ariaLabel,
    className,
    ...props
}: PropTypes) {
    const pickText = usePickText()

    return (
        <button
            className={buttonClassName({ color, variant, size, className })}
            {...props}
            title={pickText(title)}
            aria-label={pickText(ariaLabel)}
        >
            {pickText(children)}
        </button>
    )
}

'use client'
import { defineKind } from './kind'
import { EditableText } from '@/components/EditableTextField/EditableTextField'
import { useRef } from 'react'
import type { UncontrolledBinding } from './kind'

/**
 * Text edited where it is shown, such as a title, through `EditableTextField`'s frame. `as` is the
 * element the text is shown in. Enter submits the form once the text has been typed in.
 */
export const inPlaceTextKind = defineKind.uncontrolled<InPlaceTextSpec>('', InPlaceText)

type InPlaceTextSpec = { writes: string, props: { as?: 'h1' | 'h2' | 'span', className?: string } }

function InPlaceText({ label, field, as: Element = 'span', className }: {
    label: string,
    field: UncontrolledBinding<string>,
} & InPlaceTextSpec['props']) {
    // Not compared with `initialValue`: after a save the form is not made anew, so the first text typed back
    // differs from it.
    const typed = useRef(false)
    return (
        <EditableText
            label={label}
            onInput={text => {
                typed.current = true
                field.set(text)
            }}
            onBlur={field.leave}
            onEnter={event => {
                if (typed.current) event.currentTarget.closest('form')?.requestSubmit()
            }}
        >
            <Element className={className}>{typeof field.initialValue === 'string' ? field.initialValue : ''}</Element>
        </EditableText>
    )
}

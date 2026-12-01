'use client'
import { defineKind } from './kind'
import { EditableText } from '@/components/EditableTextField/EditableTextField'
import { useRef, useState } from 'react'
import type { FieldBinding } from './kind'

/**
 * Text edited where it is shown, such as a title, through `EditableTextField`'s frame. `as` is the
 * element the text is shown in. Enter submits the form once the text has been typed in.
 */
export const inPlaceTextKind = defineKind<InPlaceTextSpec>('', InPlaceText, { uncontrolled: true })

type InPlaceTextSpec = { writes: string, props: { as?: 'h1' | 'h2' | 'span', className?: string } }

function InPlaceText({ label, field, as: Element = 'span', className }: {
    label: string,
    field: FieldBinding<string>,
} & InPlaceTextSpec['props']) {
    // What is typed stays in the element, so it is given the text once and is never set anew while typed in.
    const [shown] = useState(typeof field.value === 'string' ? field.value : '')
    // Not compared with `shown`: after a save the form is not made anew, so the first text typed back differs from it.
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
            <Element className={className}>{shown}</Element>
        </EditableText>
    )
}

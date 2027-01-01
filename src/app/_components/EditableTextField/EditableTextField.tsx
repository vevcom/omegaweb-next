'use client'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faPencil } from '@fortawesome/free-solid-svg-icons'
import type { HTMLAttributes, KeyboardEvent, ReactNode } from 'react'

/**
 * The text edited in place, framed and marked with a pencil. `children` is the text it starts with, which
 * must stay the same on every render, since what is typed is known to the browser alone and React would
 * write a new text over it. `after` is what stands beside it in the frame's box, such as the button that
 * saves it. Enter types no line break, and is handed to `onEnter`.
 */
export function EditableText({ children, after, label, onInput, onEnter, onBlur, props }: {
    children: ReactNode,
    after?: ReactNode,
    /** What a screen reader names the text by. */
    label?: string,
    onInput: (text: string) => void,
    onEnter?: (event: KeyboardEvent<HTMLDivElement>) => void,
    onBlur?: () => void,
    props?: Omit<HTMLAttributes<HTMLElement>, 'children' | 'contentEditable'>,
}) {
    return (
        <div className="relative">
            <div
                className="
                    relative p-[0.8rem] border border-solid border-primary rounded-round
                    focus:outline-2 focus:outline-primary
                "
                contentEditable={true}
                suppressContentEditableWarning
                role={label ? 'textbox' : undefined}
                aria-label={label}
                onInput={event => onInput(event.currentTarget.textContent || '')}
                onBlur={onBlur}
                {...props}
                onKeyDown={event => {
                    if (event.key !== 'Enter') return
                    event.preventDefault()
                    onEnter?.(event)
                }}
            >
                {children}
            </div>
            <FontAwesomeIcon className="absolute right-[0.4rem] top-[0.4rem] text-primary" icon={faPencil} />
            {after}
        </div>
    )
}

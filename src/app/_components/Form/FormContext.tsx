'use client'
import { errorRoomClassName } from '@/components/Form/constants'
import { dotClassNames } from '@/components/UI/Tabs'
import { Children, Fragment, createContext, isValidElement } from 'react'
import type { ReactNode } from 'react'
import type { ErrorMessage } from '@/services/error'
import type { SoftIssue } from '@/services/softCheck'

const softLevelWords: Record<SoftIssue['level'], string> = {
    missing: 'Mangler:',
    warning: 'Advarsel:',
}

type FormContextType = {
    inputErrors: Partial<Record<string, ErrorMessage[]>>,
    /** The name of every field the server refused, also those whose errors are shown with the general ones. */
    refusedNames: string[],
    pending: boolean,
}

/**
 * What a Form shares with its sections and tabs: the errors of its inputs by name, the fields the
 * server refused, and whether it is submitting.
 */
export const FormContext = createContext<FormContextType | null>(null)

/** The children with every fragment among them replaced by its own children, so each input stands on its own. */
export function flattenChildren(children: ReactNode): ReactNode[] {
    return Children.toArray(children).flatMap(child => (
        isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment
            ? flattenChildren(child.props.children)
            : [child]
    ))
}

/** The name the errors of an input are reported under: its `name`, or its `id` without one. */
export function inputName(child: ReactNode): string | undefined {
    if (!isValidElement<{ name?: unknown, id?: unknown }>(child)) return undefined
    if (typeof child.props.name === 'string' && child.props.name) return child.props.name
    if (typeof child.props.id === 'string') return child.props.id
    return undefined
}

/**
 * One input of a Form, with the room for its errors below it, which an input that shows nothing
 * takes only when there is something to show. Without an error it shows what a soft check found at
 * it, muted and after a dot of its level, which a screen reader is told in words, so it is not read
 * as a refusal.
 */
export function FormInputSlot({ input, errors, softIssue, reserveLine = true, pending }: {
    input: ReactNode,
    errors: ErrorMessage[],
    softIssue?: Pick<SoftIssue, 'level' | 'message'>,
    reserveLine?: boolean,
    pending: boolean,
}) {
    const shownSoftly = errors.length === 0 ? softIssue : undefined
    return (
        <span>
            <div>
                {input}
            </div>
            <p className={`
                flex flex-col
                ${reserveLine ? errorRoomClassName : ''}
                ${shownSoftly ? 'text-base-content/80' : 'text-error'}
                ${pending ? 'invisible' : ''}
            `}>
                {shownSoftly ? <span className="flex items-center gap-2">
                    <span aria-hidden className={`
                        size-2.5 shrink-0 rounded-full
                        ${dotClassNames[shownSoftly.level]}
                    `} />
                    <span className="sr-only">{softLevelWords[shownSoftly.level]}</span>
                    {shownSoftly.message}
                </span> : errors[0]?.message}
            </p>
        </span>
    )
}

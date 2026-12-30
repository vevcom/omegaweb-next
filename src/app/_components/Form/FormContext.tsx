'use client'
import { errorRoomClassName } from '@/components/Form/constants'
import { dotClassNames } from '@/components/UI/Tabs'
import { isValidElement, useId } from 'react'
import type { AriaRole, ReactNode } from 'react'
import type { ErrorMessage } from '@/services/error'
import type { SoftIssue } from '@/services/softCheck'

const softLevelWords: Record<SoftIssue['level'], string> = {
    missing: 'Mangler:',
    warning: 'Advarsel:',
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
 * takes only when there is something to show. With `errorRoom` false it keeps no room, and what it
 * shows is laid over what is below the input. Its errors are an alert, as the form's general error
 * is, so a screen reader tells one when it comes. Without an error it shows what a soft check found
 * at it, muted and after a dot of its level, which a screen reader is told in words, and no alert, so
 * it is not read as a refusal.
 */
export function FormInputSlot({ input, errors, softIssue, reserveLine = true, errorRoom = true, pending }: {
    input: ReactNode,
    errors: ErrorMessage[],
    softIssue?: Pick<SoftIssue, 'level' | 'message'>,
    reserveLine?: boolean,
    errorRoom?: boolean,
    pending: boolean,
}) {
    const shownSoftly = errors.length === 0 ? softIssue : undefined
    const shown = shownSoftly ? <span className="flex items-center gap-2">
        <span aria-hidden className={`
            size-2.5 shrink-0 rounded-full
            ${dotClassNames[shownSoftly.level]}
        `} />
        <span className="sr-only">{softLevelWords[shownSoftly.level]}</span>
        {shownSoftly.message}
    </span> : errors[0]?.message
    const shownClassName = `
        ${shownSoftly ? 'text-base-content/80' : 'text-error'}
        ${pending ? 'invisible' : ''}
    `
    const role = shownSoftly ? undefined : 'alert'

    if (!errorRoom) {
        return <InputWithErrorLaidOver input={input} role={role} className={shownClassName}>{shown}</InputWithErrorLaidOver>
    }
    return (
        <span>
            <div>
                {input}
            </div>
            <p role={role} className={`
                flex flex-col
                ${reserveLine ? errorRoomClassName : ''}
                ${shownClassName}
            `}>
                {shown}
            </p>
        </span>
    )
}

function InputWithErrorLaidOver({ input, role, className, children }: {
    input: ReactNode,
    role?: AriaRole,
    className: string,
    children: ReactNode,
}) {
    const anchorName = useAnchorName()
    return (
        <span className="relative block">
            <div style={{ anchorName }}>
                {input}
            </div>
            <LaidOverError anchorName={anchorName} role={role} className={`
                flex flex-col
                ${className}
            `}>
                {children}
            </LaidOverError>
        </span>
    )
}

/**
 * An error that belongs to no field, laid over what is below the form it stands in, which is `relative`.
 * Its anchor is the form, so wherever it turns it leaves a button that is the whole form uncovered. A tall
 * form is its anchor only at its end, since above all of it may be off the screen. With `alignRight` it ends
 * at the right edge of the form and goes out to the left.
 */
export function ErrorLaidOverForm({ alignRight, children }: { alignRight?: boolean, children: ReactNode }) {
    const anchorName = useAnchorName()
    return (
        <>
            <span className="absolute inset-x-0 bottom-0 h-full max-h-20 pointer-events-none" style={{ anchorName }} />
            <LaidOverError anchorName={anchorName} role="alert" alignRight={alignRight} className="text-s text-error">
                {children}
            </LaidOverError>
        </>
    )
}

/**
 * What a piece given `errorRoom={false}` shows in place of its room: laid over what is below its
 * anchor, as wide as the anchor or a little wider, on a background, so nothing moves when it comes or
 * goes, and clicks pass through it. Where the browser has anchor positioning it is fixed to the
 * anchor, so a pop-up or a table that scrolls does not cut it off, unless a transform, a filter or a
 * containment stands between, and it turns above the anchor where there is no room below, and out to
 * the left from the anchor's right edge where there is none to the right, or always with `alignRight`,
 * since a row that is its containing block is too low for it to be turned. In a row with room neither below
 * nor above it stands beside the anchor. Elsewhere the anchor's declarations are dropped, and it stands
 * right below the anchor inside the piece, which is `relative`, where what scrolls may cut it off.
 */
function LaidOverError({ anchorName, role, alignRight = false, className, children }: {
    anchorName: string,
    role?: AriaRole,
    alignRight?: boolean,
    className?: string,
    children: ReactNode,
}) {
    return (
        <p
            role={role}
            className={`
                absolute top-full z-3 m-0 w-max max-w-[max(100%,16rem)] px-2 py-0.5 rounded-sm bg-base-100 shadow-md
                pointer-events-none
                empty:hidden
                supports-[anchor-name:--a]:fixed supports-[anchor-name:--a]:w-auto
                ${alignRight ? 'right-0' : 'left-0'}
                ${className ?? ''}
            `}
            style={{
                positionAnchor: anchorName,
                top: 'anchor(bottom)',
                ...(alignRight ? { right: 'anchor(right)' } : { left: 'anchor(left)' }),
                maxWidth: 'max(anchor-size(width), 16rem)',
                positionTryFallbacks: 'flip-block, flip-inline, flip-block flip-inline, '
                    + '--beside-anchor, --beside-anchor flip-inline',
            }}
        >
            {children}
        </p>
    )
}

/** A name for an anchor that no other piece on the page has. */
function useAnchorName() {
    return `--error-room${useId()}`
}

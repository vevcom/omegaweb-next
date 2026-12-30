'use client'
import { AllowedContent, EditableContent } from './EditMode'
import { useVerdict } from '@/hooks/capabilities/decidedCapability'
import { openedForm } from '@/lib/capabilities/bound'
import type { AuthorizerDataBound, Gated, Mountable, NothingLeftToBind } from './mountable'
import type { AllowedProps, EditableProps } from './EditMode'
import type { BoundValue } from '@/lib/capabilities/bound'
import type { Carrying, SubmitterWhat } from '@/lib/capabilities/boundTypes'
import type { ReactNode } from 'react'

/**
 * `Form.Form`, which mounts a submitter with nothing left to bind. Beside it it is given what the form takes of itself:
 * every prop of the form but its body, and the form's own values as `props`.
 */
export function MountedForm<Side, Implementation, Unbound>(
    props: Side & { submitter: Mountable<Side, Implementation, Unbound> & NothingLeftToBind<Unbound> },
) {
    const { form: { Mount }, capability, owner } = openedForm(props.submitter)
    return <Mount capability={capability} side={props} values={owner} />
}

/** `Form.Editable`, the content shown as the form of the submitter would be with `editMode`. */
export function MountedEditable<Side, Implementation, Unbound>({ submitter, ...gate }: EditableProps & {
    submitter: Mountable<Side, Implementation, Unbound> & AuthorizerDataBound<Unbound>,
}) {
    return <EditableContent {...gate} verdict={useVerdictOf(submitter)} />
}

/**
 * `Form.Allowed`, the content shown as the form of the submitter would be with no `editMode`. Given `anyOf`,
 * submitters in place of one, it is shown to those any of them lets in: each is the next one's `fallback`.
 */
export function MountedAllowed<Side, Implementation, Unbound>({ submitter, anyOf, fallback, children }: AllowedProps & (
    | { submitter: Mountable<Side, Implementation, Unbound> & AuthorizerDataBound<Unbound>, anyOf?: undefined }
    | { anyOf: readonly [Gated, ...Gated[]], submitter?: undefined }
)) {
    if (!anyOf) return <AllowedByOne submitter={submitter} fallback={fallback}>{children}</AllowedByOne>
    return anyOf.reduceRight<ReactNode>(
        (otherwise, one) => <AllowedByOne submitter={one} fallback={otherwise}>{children}</AllowedByOne>,
        fallback,
    )
}

function AllowedByOne({ submitter, ...gate }: AllowedProps & { submitter: AnySubmitter }) {
    return <AllowedContent {...gate} verdict={useVerdictOf(submitter)} />
}

function useVerdictOf(submitter: AnySubmitter) {
    const { capability, owner } = openedForm(submitter)
    return useVerdict(capability, owner.authorizerData)
}

type AnySubmitter = BoundValue & Carrying<(value: never) => SubmitterWhat<unknown, unknown>, unknown>

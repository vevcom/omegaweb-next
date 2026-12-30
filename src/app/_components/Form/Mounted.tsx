'use client'
import { walked } from '@/lib/capabilities/bound'
import type { Gated, Mountable, NothingLeftToBind, AuthorizerDataBound } from './mountable'
import type { FormParts } from './MakeForm'
import type { AllowedProps, EditableProps } from './EditMode'
import type { SubmitterData } from '@/components/Submitter/bound'
import type { BoundValue, BoundValues, Opened } from '@/lib/capabilities/bound'
import type { Carrying, SubmitterWhat } from '@/lib/capabilities/boundTypes'
import type { ReactNode } from 'react'

/**
 * `Form.Form`, which mounts a submitter with nothing left to bind: one bound by `Submitter.bind` or given its
 * capability by `Submitter.setCapability`, or one made from a capability that needs nothing. Beside it it is given what
 * the form takes of itself: every prop of the form but its body, and the form's own values as `props`.
 */
export function MountedForm<Side, Implementation, Unbound>(
    props: Side & { submitter: Mountable<Side, Implementation, Unbound> & NothingLeftToBind<Unbound> },
) {
    const { form: { Mount }, capability, owner } = openedForm(props.submitter)
    return <Mount capability={capability} side={props} owner={owner} />
}

/** `Form.Editable`, the content shown as the form of the submitter would be with `editMode`. */
export function MountedEditable<Side, Implementation, Unbound>(
    props: EditableProps & { submitter: Mountable<Side, Implementation, Unbound> & AuthorizerDataBound<Unbound> },
) {
    const { form: { Editable }, capability, owner } = openedForm(props.submitter)
    return <Editable capability={capability} gate={props} owner={owner} />
}

/**
 * `Form.Allowed`, the content shown as the form of the submitter would be with no `editMode`. Given `anyOf`,
 * submitters in place of one, it is shown to those any of them lets in: each is the next one's `fallback`.
 */
export function MountedAllowed<Side, Implementation, Unbound>(
    props: AllowedProps & (
        | { submitter: Mountable<Side, Implementation, Unbound> & AuthorizerDataBound<Unbound>, anyOf?: undefined }
        | { anyOf: readonly [Gated, ...Gated[]], submitter?: undefined }
    ),
) {
    if (props.anyOf) {
        return props.anyOf.reduceRight<ReactNode>(
            (fallback, submitter) => <AnyAllowed submitter={submitter} fallback={fallback}>
                {props.children}
            </AnyAllowed>,
            props.fallback,
        )
    }
    const { form: { Allowed }, capability, owner } = openedForm(props.submitter)
    return <Allowed capability={capability} gate={props} owner={owner} />
}

function AnyAllowed({ submitter, ...gate }: AllowedProps & { submitter: Gated }) {
    const { form: { Allowed }, capability, owner } = openedForm(submitter)
    return <Allowed capability={capability} gate={gate} owner={owner} />
}

/** The form a submitter stands for, which takes the `Side` the submitter says, with its capability and what is bound. */
function openedForm<Side>(
    submitter: (BoundValue | SubmitterData) & Carrying<(value: never) => SubmitterWhat<Side, unknown>, unknown>,
) {
    return walked<Opened<object> & { readonly form: FormParts<Side, object, BoundValues> }>(submitter, { withForm: true })
}

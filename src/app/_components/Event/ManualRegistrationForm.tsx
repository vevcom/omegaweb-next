'use client'
import { texts } from './texts'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import HorizontalSelector from '@/components/UI/HorizontalSelector'
import { eventRegistrationCapabilities } from '@/capabilities/events/registration/capabilities'
import { displaySlot } from '@/services/events/slots/display'
import { useState } from 'react'
import type { SlotOfVariant } from '@/services/events/slots/types'
import type { EventAccess } from '@/services/events/types'

const registerGuestConfig = { capability: eventRegistrationCapabilities.createGuest }

const RegisterMemberSubmitter = Submitter.fromCapability(
    { capability: eventRegistrationCapabilities.createAsAdmin },
    ({ Field, Values }) => (placement: PlacementProps) => <>
        <Values of={['variantId']}>
            {([variantId]) => <PlacementFields Field={Field} variantId={variantId} {...placement} />}
        </Values>
        <Field kind="user" name="userId" label={texts.user} />
        <Values of={['userId']}>
            {([userId]) => userId !== undefined && <div className="sticky -bottom-1 z-2 pt-3 pb-1 bg-base-100">
                <Form.SubmitButton className="w-full!">{texts.registerUser}</Form.SubmitButton>
            </div>}
        </Values>
    </>,
)

const RegisterGuestSubmitter = Submitter.fromCapability(
    registerGuestConfig,
    ({ Field, Values }) => (placement: PlacementProps) => <>
        <Values of={['variantId']}>
            {([variantId]) => <PlacementFields Field={Field} variantId={variantId} {...placement} />}
        </Values>
        <Field kind="string" name="name" label={texts.name} />
        <Field kind="string" name="note" label={texts.note} />
    </>,
)

type Variant = { id: number, name: string, quotas: { id: number, name: string }[] }
type PropTypes = {
    eventId: number,
    variants: Variant[],
    /** The slots of each slotted variant, by its id. */
    slotsOfVariants: Record<number, SlotOfVariant[]>,
    access: EventAccess,
}

export default function ManualRegistrationForm(props: PropTypes) {
    if (props.variants.length === 0) return null
    return <RegisterOthers {...props} />
}

/** The one chosen where both may be registered, and otherwise the one that may. */
function RegisterOthers({ eventId, access, ...placement }: PropTypes) {
    const [choice, setChoice] = useState<'member' | 'guest'>('member')
    const members = Submitter.bind(RegisterMemberSubmitter, { params: { eventId }, authorizerData: access })
    const guests = Submitter.bind(RegisterGuestSubmitter, { params: { eventId }, authorizerData: access })
    const guestForm = <Form.Form
        submitter={guests}
        props={placement}
        submitText={texts.registerGuest}
        refreshOnSuccess
    />

    return <div className="flex flex-col gap-3">
        <Form.Allowed submitter={members}>
            <Form.Allowed submitter={guests}>
                <HorizontalSelector
                    name="registerWho"
                    value={choice}
                    onChange={setChoice}
                    options={[
                        { value: 'member', label: texts.member },
                        { value: 'guest', label: texts.guestWithoutUser },
                    ]}
                    className="self-start"
                />
            </Form.Allowed>
        </Form.Allowed>
        {choice === 'guest' ? guestForm : <Form.Form
            submitter={members}
            props={placement}
            fallback={guestForm}
            submitButton={false}
            refreshOnSuccess
        />}
    </div>
}

/**
 * Which variant, which of its quotas and which of its free slots the administrator puts the
 * registration in. A quota or a slot of another variant is not offered, nor a slot taken since it
 * was picked, so the select shows the first option then.
 */
function PlacementFields({ Field, variants, slotsOfVariants, variantId }:
    Pick<PlacementBody['members'], 'Field'> & PlacementProps & { variantId: number | undefined }
) {
    const variant = variants.find(candidate => candidate.id === variantId) ?? variants[0]
    const freeSlots = slotsOfVariants[variant.id]?.filter(slot => slot.free)
    return <div className="
        grid grid-cols-2 gap-x-4
        max-mobile:grid-cols-1
    ">
        {variants.length > 1 && <Field
            kind="select"
            name="variantId"
            label={texts.variant}
            options={variants.map(candidate => ({ value: candidate.id, label: candidate.name }))}
        />}
        {variant.quotas.length > 1 && <Field
            kind="select"
            name="quotaId"
            label={texts.quota}
            options={[
                { value: null, label: texts.firstQuotaWithRoom },
                ...variant.quotas.map(quota => ({ value: quota.id, label: quota.name })),
            ]}
        />}
        {freeSlots && <Field
            kind="select"
            name="slotId"
            label={texts.slot}
            options={[
                { value: null, label: freeSlots.length > 0 ? texts.chooseFreeSlot : texts.noFreeSlots },
                ...freeSlots.map(slot => ({ value: slot.id, label: displaySlot(slot) })),
            ]}
        />}
    </div>
}

type PlacementProps = Pick<PropTypes, 'variants' | 'slotsOfVariants'>

/** What the placement is given, whose field the member's form's fits too. */
type PlacementBody = Submitter.BodyOf<typeof registerGuestConfig, PlacementProps>

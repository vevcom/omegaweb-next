'use client'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import HorizontalSelector from '@/components/UI/HorizontalSelector'
import { eventRegistrationCapabilities } from '@/capabilities/events/registration/capabilities'
import { displaySlot } from '@/services/events/slots/display'
import { useState } from 'react'
import type { SlotBoard } from '@/services/events/slots/types'
import type { EventAccess } from '@/services/events/types'

const registerGuestConfig = { capability: eventRegistrationCapabilities.createGuest }

const RegisterMemberSubmitter = Submitter.fromCapability(
    { capability: eventRegistrationCapabilities.createAsAdmin },
    ({ Field, Values }) => (placement: PlacementProps) => <>
        <Values of={['variantId']}>
            {([variantId]) => <PlacementFields Field={Field} variantId={variantId} {...placement} />}
        </Values>
        <Field kind="user" name="userId" label="Bruker" />
        <Values of={['userId']}>
            {([userId]) => userId !== undefined && <div className="sticky -bottom-1 z-2 pt-3 pb-1 bg-base-100">
                <Form.SubmitButton.Styled className="w-full!">Meld på</Form.SubmitButton.Styled>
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
        <Field kind="string" name="name" label="Navn" />
        <Field kind="string" name="note" label="Notat" />
    </>,
)

type Variant = { id: number, name: string, quotas: { id: number, name: string }[] }
type PropTypes = {
    eventId: number,
    variants: Variant[],
    /** The slots of each slotted variant by its id, with who holds them. */
    slotBoards: Record<number, SlotBoard>,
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
        submitText="Meld på gjesten"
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
                        { value: 'member', label: 'Medlem' },
                        { value: 'guest', label: 'Gjest uten bruker' },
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
function PlacementFields({ Field, variants, slotBoards, variantId }:
    Pick<PlacementBody['members'], 'Field'> & PlacementProps & { variantId: number | undefined }
) {
    const variant = variants.find(candidate => candidate.id === variantId) ?? variants[0]
    const freeSlots = slotBoards[variant.id]?.slots.filter(slot => slot.holder === null)
    return <div className="
        grid grid-cols-2 gap-x-4
        max-mobile:grid-cols-1
    ">
        {variants.length > 1 && <Field
            kind="select"
            name="variantId"
            label="Variant"
            options={variants.map(candidate => ({ value: candidate.id, label: candidate.name }))}
        />}
        {variant.quotas.length > 1 && <Field
            kind="select"
            name="quotaId"
            label="Kvote"
            options={[
                { value: null, label: 'Første kvote med ledig plass' },
                ...variant.quotas.map(quota => ({ value: quota.id, label: quota.name })),
            ]}
        />}
        {freeSlots && <Field
            kind="select"
            name="slotId"
            label="Tidsluke"
            options={[
                { value: null, label: freeSlots.length > 0 ? 'Velg en ledig tidsluke' : 'Ingen ledige, venteliste' },
                ...freeSlots.map(slot => ({ value: slot.id, label: displaySlot(slot) })),
            ]}
        />}
    </div>
}

type PlacementProps = Pick<PropTypes, 'variants' | 'slotBoards'>

/** What the placement is given, whose field the member's form's fits too. */
type PlacementBody = Submitter.BodyOf<typeof registerGuestConfig, PlacementProps>

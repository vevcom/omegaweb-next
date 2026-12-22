'use client'
import { RegisterGuestSubmitter, RegisterMemberSubmitter } from './ManualRegistrationSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import HorizontalSelector from '@/components/UI/HorizontalSelector'
import { useState } from 'react'
import type { EventAccess } from '@/services/events/types'

type Variant = { id: number, name: string, quotas: { id: number, name: string }[] }
type PropTypes = {
    eventId: number,
    variants: Variant[],
    access: EventAccess,
}

export default function ManualRegistrationForm(props: PropTypes) {
    if (props.variants.length === 0) return null
    return <RegisterOthers {...props} />
}

/** The one chosen where both may be registered, and otherwise the one that may. */
function RegisterOthers({ eventId, variants, access }: PropTypes) {
    const [choice, setChoice] = useState<'member' | 'guest'>('member')
    const members = Submitter.bind(RegisterMemberSubmitter, { params: { eventId }, authorizerData: access })
    const guests = Submitter.bind(RegisterGuestSubmitter, { params: { eventId }, authorizerData: access })
    const guestForm = <Form.Form
        submitter={guests}
        props={{ variants }}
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
            props={{ variants }}
            fallback={guestForm}
            submitButton={false}
            refreshOnSuccess
        />}
    </div>
}

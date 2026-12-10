'use client'
import Form from '@/components/Form/Form'
import HorizontalSelector from '@/components/UI/HorizontalSelector'
import UserList from '@/components/User/UserList/UserList'
import TextInput from '@/components/UI/TextInput'
import { SelectNumber, SelectNumberPossibleNULL } from '@/components/UI/Select'
import {
    createEventRegistrationAsAdminAction,
    createGuestEventRegistrationAction,
} from '@/services/events/registration/actions'
import { useState } from 'react'
import type { ActionReturn } from '@/services/actionTypes'
import type { AllowedCapabilitiesJsObject } from '@/auth/authorizer/capabilities'
import type { EventRegistration } from '@/prisma-generated-pn-types'
import type { UserBasic } from '@/services/users/types'

type Variant = { id: number, name: string, quotas: { id: number, name: string }[] }
type Placement = { variantId: number, quotaId: number | undefined }
type PropTypes = {
    eventId: number,
    variants: Variant[],
    allowed: AllowedCapabilitiesJsObject<'registerAsAdmin' | 'registerGuest'>,
}

/** Which variant, and which of its quotas, the administrator puts the registration in. */
function usePlacement(variants: Variant[]) {
    const [variantId, setVariantId] = useState(variants[0]?.id)
    const [quotaId, setQuotaId] = useState<number | 'NULL'>('NULL')
    const variant = variants.find(candidate => candidate.id === variantId) ?? variants[0]
    const placement: Placement = { variantId: variant.id, quotaId: quotaId === 'NULL' ? undefined : quotaId }

    const picker = <>
        {variants.length > 1 && <SelectNumber
            label="Variant"
            name="variantId"
            options={variants.map(candidate => ({ value: candidate.id, label: candidate.name }))}
            value={variant.id}
            onChange={value => {
                setVariantId(value)
                setQuotaId('NULL')
            }}
        />}
        {variant.quotas.length > 1 && <SelectNumberPossibleNULL
            label="Kvote"
            name="quotaId"
            options={[
                { value: 'NULL', label: 'Første kvote med ledig plass' },
                ...variant.quotas.map(quota => ({ value: quota.id, label: quota.name })),
            ]}
            value={quotaId}
            onChange={setQuotaId}
        />}
    </>
    return { placement, picker }
}

function MemberRegistrationForm({ eventId, placement }: { eventId: number, placement: Placement }) {
    const [user, setUser] = useState<UserBasic | null>(null)

    const action = async (): Promise<ActionReturn<EventRegistration>> => {
        if (!user) {
            return {
                success: false,
                errorCode: 'BAD PARAMETERS',
                httpCode: 400,
                error: [{
                    message: 'Ingen bruker er valgt'
                }]
            }
        }

        return await createEventRegistrationAsAdminAction(
            { params: { eventId } },
            { data: { userId: user.id, ...placement } },
        )
    }

    return <>
        <UserList
            disableFilters={{
                COMMITTEE: true,
                CLASS: true,
                STUDY_PROGRAMME: true,
                OMEGA_MEMBERSHIP_GROUP: true,
            }}
            onRowClick={null}
            selected={user ? [user.id] : []}
            onToggleClick={setUser}
        />
        <Form
            submitText={user ? `Meld på ${user.firstname} ${user.lastname}` : 'Velg en bruker'}
            action={action}
            disabled={!user}
            refreshOnSuccess
            successCallback={() => setUser(null)}
            className="sticky -bottom-1 z-2 pt-3 pb-1 bg-base-100"
            buttonClassName="w-full!"
        />
    </>
}

function GuestRegistrationForm({ eventId, placement }: { eventId: number, placement: Placement }) {
    return <Form
        submitText="Meld på gjesten"
        action={(guest: FormData) => createGuestEventRegistrationAction(
            { params: { eventId } },
            { data: { name: textOf(guest.get('name')), note: textOf(guest.get('note')), ...placement } },
        )}
        refreshOnSuccess
    >
        <TextInput name="name" label="Navn" />
        <TextInput name="note" label="Notat" />
    </Form>
}

/** The one chosen where both may be registered, and otherwise the one that may. */
function whoToRegister(choice: 'member' | 'guest', canRegisterMembers: boolean, canRegisterGuests: boolean) {
    if (canRegisterMembers && canRegisterGuests) return choice
    return canRegisterMembers ? 'member' : 'guest'
}

function RegisterOthers({ eventId, variants, allowed }: PropTypes) {
    const { placement, picker } = usePlacement(variants)
    const canRegisterMembers = allowed.registerAsAdmin.authorized
    const canRegisterGuests = allowed.registerGuest.authorized
    const [choice, setChoice] = useState<'member' | 'guest'>('member')
    const who = whoToRegister(choice, canRegisterMembers, canRegisterGuests)

    return <div className="flex flex-col gap-3">
        {canRegisterMembers && canRegisterGuests && <HorizontalSelector
            name="registerWho"
            value={who}
            onChange={setChoice}
            options={[
                { value: 'member', label: 'Medlem' },
                { value: 'guest', label: 'Gjest uten bruker' },
            ]}
            className="self-start"
        />}
        <div className="
            grid grid-cols-2 gap-x-4
            max-mobile:grid-cols-1
        ">
            {picker}
        </div>
        {who === 'guest' && <GuestRegistrationForm eventId={eventId} placement={placement} />}
        {who === 'member' && <MemberRegistrationForm eventId={eventId} placement={placement} />}
    </div>
}

export default function ManualRegistrationForm(props: PropTypes) {
    if (props.variants.length === 0) return null
    return <RegisterOthers {...props} />
}

function textOf(value: FormDataEntryValue | null) {
    return typeof value === 'string' ? value : ''
}

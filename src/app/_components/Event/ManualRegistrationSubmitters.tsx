'use client'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { eventRegistrationCapabilities } from '@/capabilities/events/registration/capabilities'

const registerGuestConfig = { capability: eventRegistrationCapabilities.createGuest }

export const RegisterMemberSubmitter = Submitter.fromCapability(
    { capability: eventRegistrationCapabilities.createAsAdmin },
    ({ Field, Values }) => ({ variants }: PlacementProps) => <>
        <Values of={['variantId']}>
            {([variantId]) => <PlacementFields Field={Field} variants={variants} variantId={variantId} />}
        </Values>
        <Field kind="user" name="userId" label="Bruker" />
        <Values of={['userId']}>
            {([userId]) => userId !== undefined && <div className="sticky -bottom-1 z-2 pt-3 pb-1 bg-base-100">
                <Form.SubmitButton className="w-full!">Meld på</Form.SubmitButton>
            </div>}
        </Values>
    </>,
)

export const RegisterGuestSubmitter = Submitter.fromCapability(
    registerGuestConfig,
    ({ Field, Values }) => ({ variants }: PlacementProps) => <>
        <Values of={['variantId']}>
            {([variantId]) => <PlacementFields Field={Field} variants={variants} variantId={variantId} />}
        </Values>
        <Field kind="string" name="name" label="Navn" />
        <Field kind="string" name="note" label="Notat" />
    </>,
)

/**
 * Which variant, and which of its quotas, the administrator puts the registration in. A quota of
 * another variant is not offered, so the select shows the first option when the variant changes.
 */
function PlacementFields({ Field, variants, variantId }: Pick<PlacementBody['members'], 'Field'> & PlacementProps & {
    variantId: number | undefined,
}) {
    const variant = variants.find(candidate => candidate.id === variantId) ?? variants[0]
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
    </div>
}

type PlacementProps = { variants: { id: number, name: string, quotas: { id: number, name: string }[] }[] }

/** What the placement is given, whose field the member's form's fits too. */
type PlacementBody = Submitter.BodyOf<typeof registerGuestConfig, PlacementProps>

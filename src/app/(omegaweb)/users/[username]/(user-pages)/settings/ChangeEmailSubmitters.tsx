'use client'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { UserFiltered } from '@/services/users/types'

type ChangeEmailProps = {
    user: Pick<UserFiltered, 'email' | 'emailVerified' | 'acceptedTerms'>,
}

export const ChangeEmailSubmitter = Submitter.fromCapability(
    { capability: userCapabilities.registerNewEmail },
    ({ Field, Result }) => ({ user }: ChangeEmailProps) => <>
        <Form.Text>
            <p>Nåværende e-post: {user.email}{user.emailVerified ? '' : ' (ikke bekreftet)'}</p>
        </Form.Text>
        <Field kind="string" name="email" label="Ny e-post" />
        {user.acceptedTerms && (
            <Field kind="password" name="currentPassword" label="Nåværende passord" current />
        )}
        <Form.SubmitButton>Endre e-post</Form.SubmitButton>
        <Result>{result => result && <p>
            {result.verified
                ? `E-posten er ${result.email}.`
                : `Vi har sendt en bekreftelseslenke til ${result.email}. E-posten endres når lenken er fulgt.`}
        </p>}</Result>
    </>,
)

'use client'
import { ChangeEmailField, ChangeEmailResult, ChangeEmailSubmitter } from './changeEmailSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import type { UserFiltered } from '@/services/users/types'

type PropTypes = {
    user: UserFiltered,
}

/**
 * Changes a user's email the way the sign-up flow sets it: the new address is only taken into use
 * once the link sent to it has been followed - unless it is the user's Feide email, which Feide has
 * already verified. A registered user has a password, and has to give it.
 */
export default function ChangeEmailForm({ user }: PropTypes) {
    return (
        <ChangeEmailSubmitter
            params={{ id: user.id, site: 'OMEGAWEB' }}
            authorizerData={{ userId: user.id }}
            defaultValues={{ email: user.email }}
            title="E-post"
            submitButton={false}
            refreshOnSuccess
        >
            <Form.Text>
                <p>Nåværende e-post: {user.email}{user.emailVerified ? '' : ' (ikke bekreftet)'}</p>
            </Form.Text>
            <ChangeEmailField kind="string" name="email" label="Ny e-post" />
            {user.acceptedTerms && (
                <ChangeEmailField kind="password" name="currentPassword" label="Nåværende passord" current />
            )}
            <Form.SubmitButton>Endre e-post</Form.SubmitButton>
            <ChangeEmailResult>{result => result && <p>
                {result.verified
                    ? `E-posten er ${result.email}.`
                    : `Vi har sendt en bekreftelseslenke til ${result.email}. E-posten endres når lenken er fulgt.`}
            </p>}</ChangeEmailResult>
        </ChangeEmailSubmitter>
    )
}

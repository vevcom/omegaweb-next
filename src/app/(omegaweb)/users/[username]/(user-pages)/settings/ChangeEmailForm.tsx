'use client'
import { texts } from './texts'
import { ChangeEmailSubmitter } from './ChangeEmailSubmitters'
import UserProfileSettingsCard from './UserProfileSettingsCard'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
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
    const changeEmail = Submitter.bind(ChangeEmailSubmitter, { authorizerData: { userId: user.id } })

    return (
        <Form.Allowed submitter={changeEmail}>
            <UserProfileSettingsCard>
                <Form.Form
                    submitter={Submitter.bind(changeEmail, { params: { id: user.id, site: 'OMEGAWEB' } })}
                    props={{
                        user: { email: user.email, emailVerified: user.emailVerified, acceptedTerms: user.acceptedTerms },
                    }}
                    defaultValues={{ email: user.email }}
                    title={texts.email}
                    submitButton={false}
                    refreshOnSuccess
                />
            </UserProfileSettingsCard>
        </Form.Allowed>
    )
}

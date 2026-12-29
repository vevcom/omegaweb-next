'use client'
import { texts } from './texts'
import PickedText from '@/components/UI/PickedText'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { UserFiltered } from '@/services/users/types'

type ChangeEmailProps = {
    user: Pick<UserFiltered, 'email' | 'emailVerified' | 'acceptedTerms'>,
}

export const ChangeEmailSubmitter = Submitter.fromCapability(
    { capability: userCapabilities.registerNewEmail },
    ({ Field, Result }) => ({ user }: ChangeEmailProps) => <>
        <Form.Text>
            <p><PickedText>
                {user.emailVerified ? texts.currentEmail(user.email) : texts.currentUnconfirmedEmail(user.email)}
            </PickedText></p>
        </Form.Text>
        <Field kind="string" name="email" label={texts.newEmail} />
        {user.acceptedTerms && (
            <Field kind="password" name="currentPassword" label={texts.currentPassword} current />
        )}
        <Form.SubmitButton>{texts.changeEmail}</Form.SubmitButton>
        <Result>{result => result && <p><PickedText>
            {result.verified ? texts.emailIs(result.email) : texts.confirmationSentTo(result.email)}
        </PickedText></p>}</Result>
    </>,
)

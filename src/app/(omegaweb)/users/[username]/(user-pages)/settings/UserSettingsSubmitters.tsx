'use client'
import { texts } from './texts'
import PickedText from '@/components/UI/PickedText'
import { omegaLinks } from '@/app/(omegaweb)/links'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { sexConfig, relationshipStatusConfig } from '@/services/users/constants'
import { RelationshipStatus, Sex } from '@/prisma-generated-pn-types'

const sexOptions = Object.values(Sex).map(sex => ({
    value: sex,
    label: sexConfig[sex].label
}))

const relationshipOptions = Object.values(RelationshipStatus).map(relationshipStatus => ({
    value: relationshipStatus,
    label: relationshipStatusConfig[relationshipStatus].label
}))

export const UpdateUserSubmitter = Submitter.fromCapability({
    capability: userCapabilities.update,
    // The user's pages live under the username, so a new one moves them.
    navigateOnSuccess: (saved, navigateWith, user) => omegaLinks.userSettings(user),
}, ({ Field }) => <>
    <Field kind="string" label={texts.firstname} name="firstname" />
    <Field kind="string" label={texts.lastname} name="lastname" />
    <Field kind="string" label={texts.username} name="username" />
</>)

export const UpdateUserProfileSubmitter = Submitter.fromCapability(
    { capability: userCapabilities.updateProfile },
    ({ Field }) => ({ emailDomain }: { emailDomain: string | undefined }) => <>
        <Form.Text>
            <p><PickedText>{texts.contactForOtherSettings(`hs@${emailDomain ?? ''}`)}</PickedText></p>
        </Form.Text>
        <Field kind="string" label={texts.mobile} name="mobile" />
        <Field kind="string" label={texts.allergies} name="allergies" />
        <Field kind="dropdown" label={texts.sex} name="sex" options={sexOptions} />
        <Field kind="string" label={texts.relationshipStatus} name="relationshipStatusText" />
        <Field
            kind="dropdown"
            label={texts.relationshipStatus}
            name="relationshipStatus"
            options={relationshipOptions}
        />
        <Field kind="boolean" label={texts.imageConsent} name="imageConsent" />
    </>,
)

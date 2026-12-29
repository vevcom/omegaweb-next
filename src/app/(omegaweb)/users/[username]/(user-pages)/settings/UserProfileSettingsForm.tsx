import { texts } from './texts'
import { UpdateUserProfileSubmitter } from './UserSettingsSubmitters'
import UserProfileSettingsCard from './UserProfileSettingsCard'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { Sex } from '@/prisma-generated-pn-types'
import type { UserFiltered } from '@/services/users/types'

type PropTypes = {
    user: UserFiltered
    emailDomain?: string
}

export default function UserProfileSettingsForm({ user, emailDomain } : PropTypes) {
    const updateProfile = Submitter.bind(UpdateUserProfileSubmitter, {
        authorizerData: { userField: { username: user.username } },
    })

    return (
        <Form.Allowed submitter={updateProfile}>
            <UserProfileSettingsCard>
                <Form.Form
                    submitter={Submitter.bind(updateProfile, { params: { username: user.username } })}
                    props={{ emailDomain }}
                    title={texts.profileSettings}
                    submitText={texts.save}
                    defaultValues={{
                        mobile: user.mobile ?? '',
                        allergies: user.allergies || '',
                        sex: user.sex ?? Sex.OTHER,
                        relationshipStatusText: user.relationshipStatusText || '',
                        relationshipStatus: user.relationshipStatus,
                        imageConsent: user.imageConsent,
                    }}
                />
            </UserProfileSettingsCard>
        </Form.Allowed>
    )
}

import { UpdateUserProfileSubmitter } from './UserSettingsSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { Sex } from '@/prisma-generated-pn-types'
import type { UserFiltered } from '@/services/users/types'

type PropTypes = {
    user: UserFiltered
    emailDomain?: string
}

export default function UserProfileSettingsForm({ user, emailDomain } : PropTypes) {
    return (
        <Form.Form
            submitter={Submitter.bind(UpdateUserProfileSubmitter, {
                params: { username: user.username },
                authorizerData: { userField: { username: user.username } },
            })}
            props={{ emailDomain }}
            title="Profilinnstillinger"
            submitText="Lagre"
            defaultValues={{
                mobile: user.mobile ?? '',
                allergies: user.allergies || '',
                sex: user.sex ?? Sex.OTHER,
                relationshipStatusText: user.relationshipStatusText || '',
                relationshipStatus: user.relationshipStatus,
                imageConsent: user.imageConsent,
            }}
        />
    )
}

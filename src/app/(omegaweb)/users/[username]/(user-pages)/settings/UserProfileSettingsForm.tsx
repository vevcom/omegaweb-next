import { UpdateUserProfileField, UpdateUserProfileSubmitter } from './userSettingsSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { sexConfig, relationshipStatusConfig } from '@/services/users/constants'
import { RelationshipStatus, Sex } from '@/prisma-generated-pn-types'
import type { UserFiltered } from '@/services/users/types'

type PropTypes = {
    user: UserFiltered
    emailDomain?: string
}

export default function UserProfileSettingsForm({ user, emailDomain } : PropTypes) {
    const sexOptions = Object.values(Sex).map(sex => ({
        value: sex,
        label: sexConfig[sex].label
    }))

    const relationshipOptions = Object.values(RelationshipStatus).map(relationshipStatus => ({
        value: relationshipStatus,
        label: relationshipStatusConfig[relationshipStatus].label
    }))

    return (
        <UpdateUserProfileSubmitter
            params={{ username: user.username }}
            authorizerData={{ userField: { username: user.username } }}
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
        >
            <Form.Text>
                <p>Har du andre brukerinnstillinger du ønsker å endre? Kontakt HS på hs@{emailDomain}</p>
            </Form.Text>
            <UpdateUserProfileField kind="string" label="Mobilnummer" name="mobile" />
            <UpdateUserProfileField kind="string" label="Allergier / diett" name="allergies" />
            <UpdateUserProfileField kind="dropdown" label="Kjønn" name="sex" options={sexOptions} />
            <UpdateUserProfileField kind="string" label="Sivilstatus" name="relationshipStatusText" />
            <UpdateUserProfileField
                kind="dropdown"
                label="Sivilstatus"
                name="relationshipStatus"
                options={relationshipOptions}
            />
            <UpdateUserProfileField kind="boolean" label="Jeg samtykker til å bli tatt bilde av" name="imageConsent" />
        </UpdateUserProfileSubmitter>
    )
}

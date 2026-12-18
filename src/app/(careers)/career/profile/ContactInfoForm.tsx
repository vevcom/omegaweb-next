import { UpdateContactInfoField, UpdateContactInfoSubmitter } from './contactInfoSubmitters'

type PropTypes = {
    username: string
    mobile: string | null
    allergies: string | null
}

export default function ContactInfoForm({ username, mobile, allergies }: PropTypes) {
    return (
        <UpdateContactInfoSubmitter
            params={{ username }}
            authorizerData={{ userField: { username } }}
            submitText="Lagre"
            refreshOnSuccess
            defaultValues={{ mobile: mobile ?? '', allergies: allergies ?? '' }}
        >
            <UpdateContactInfoField kind="string" name="mobile" label="Mobilnummer" />
            <UpdateContactInfoField kind="string" name="allergies" label="Allergier og matpreferanser" />
        </UpdateContactInfoSubmitter>
    )
}

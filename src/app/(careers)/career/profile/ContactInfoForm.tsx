import { UpdateContactInfoSubmitter } from './ContactInfoSubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'

type PropTypes = {
    username: string
    mobile: string | null
    allergies: string | null
}

export default function ContactInfoForm({ username, mobile, allergies }: PropTypes) {
    return (
        <Form.Form
            submitter={Form.bind(UpdateContactInfoSubmitter, {
                params: { username },
                authorizerData: { userField: { username } },
            })}
            submitText="Lagre"
            refreshOnSuccess
            defaultValues={{ mobile: mobile ?? '', allergies: allergies ?? '' }}
        />
    )
}

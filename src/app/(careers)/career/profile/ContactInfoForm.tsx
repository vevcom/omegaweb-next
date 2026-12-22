import { UpdateContactInfoSubmitter } from './ContactInfoSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'

type PropTypes = {
    username: string
    mobile: string | null
    allergies: string | null
}

export default function ContactInfoForm({ username, mobile, allergies }: PropTypes) {
    return (
        <Form.Form
            submitter={Submitter.bind(UpdateContactInfoSubmitter, {
                params: { username },
                authorizerData: { userField: { username } },
            })}
            submitText="Lagre"
            refreshOnSuccess
            defaultValues={{ mobile: mobile ?? '', allergies: allergies ?? '' }}
        />
    )
}

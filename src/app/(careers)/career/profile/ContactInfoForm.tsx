import { texts } from './texts'
import { UpdateContactInfoSubmitter } from './ContactInfoSubmitters'
import { Form } from '@/components/Form/Form'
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
            submitText={texts.save}
            refreshOnSuccess
            defaultValues={{ mobile: mobile ?? '', allergies: allergies ?? '' }}
        />
    )
}

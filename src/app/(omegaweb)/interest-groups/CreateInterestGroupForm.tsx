import { CreateInterestGroupSubmitter } from './InterestGroupSubmitters'
import { Form } from '@/components/Form/Form'

export default function CreateInterestGroupForm() {
    return (
        <Form.Form
            submitter={CreateInterestGroupSubmitter}
            title="Lag interessegruppe"
            submitText="Lag interessegruppe"
            className="[&_button[type=submit]]:w-auto"
            refreshOnSuccess
            closePopUpOnSuccess="Create interest group"
        />
    )
}

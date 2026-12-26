import { CreateInterestGroupSubmitter } from './InterestGroupSubmitters'
import { Form } from '@/components/Form/Form'

export default function CreateInterestGroupForm() {
    return (
        <div className="
            min-w-[50vw] min-h-[50vh] grid place-items-center
            [&_form]:grid [&_form]:place-items-center
            [&_form>*]:w-[200px] [&_form>*]:m-0
            [&_form_button[type=submit]]:w-[220px]
            [&_form>*:has(>button[type=submit])]:w-[220px]
        ">
            <h2>Lag interessegruppe</h2>
            <Form.Form
                submitter={CreateInterestGroupSubmitter}
                refreshOnSuccess
                closePopUpOnSuccess="Create interest group"
                submitText="Lag interessegruppe"
            />
        </div>
    )
}

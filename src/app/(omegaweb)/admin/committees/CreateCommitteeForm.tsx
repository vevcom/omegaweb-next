import { CreateCommitteeSubmitter } from './CreateCommitteeSubmitters'
import { Form } from '@/components/Form/Form'

/**
 * A form to create a committee. The logo fields are optional - if left empty the committee falls
 * back to the shared default committee logo, which can be replaced later from the committee's own
 * admin page.
 */
export default function CreateCommitteeForm() {
    return (
        <div>
            <Form.Form
                submitter={CreateCommitteeSubmitter}
                closePopUpOnSuccess="create committee"
                defaultValues={{ imageLicenseId: null }}
                refreshOnSuccess
            />
        </div>
    )
}

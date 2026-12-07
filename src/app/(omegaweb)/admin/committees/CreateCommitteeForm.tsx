import { CreateCommitteeSubmitter } from './CreateCommitteeSubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'
import { licenseOptions } from '@/components/LicenseChooser/licenseOptions'
import type { License } from '@/prisma-generated-pn-types'

type PropTypes = {
    licenses: License[],
}

/**
 * A form to create a committee. The logo fields are optional - if left empty the committee falls
 * back to the shared default committee logo, which can be replaced later from the committee's own
 * admin page.
 */
export default function CreateCommitteeForm({ licenses }: PropTypes) {
    return (
        <div>
            <Form.Form
                submitter={CreateCommitteeSubmitter}
                defaultValues={{ imageLicenseId: null }}
                props={{ licenses: licenseOptions(licenses) }}
            />
        </div>
    )
}

import { CreateCommitteeField, CreateCommitteeSubmitter } from './createCommitteeSubmitters'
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
            <CreateCommitteeSubmitter defaultValues={{ imageLicenseId: null }}>
                <CreateCommitteeField kind="string" name="name" label="Navn" />
                <CreateCommitteeField kind="string" name="shortName" label="Kortnavn" />
                <CreateCommitteeField kind="file" name="imageFile" label="Logo" />
                <CreateCommitteeField kind="string" name="imageAlt" label="Alternativ tekst for logo" />
                <CreateCommitteeField kind="string" name="imageCredit" label="Kreditert" />
                <CreateCommitteeField
                    kind="select"
                    name="imageLicenseId"
                    label="Lisens"
                    options={licenseOptions(licenses)}
                />
            </CreateCommitteeSubmitter>
        </div>
    )
}

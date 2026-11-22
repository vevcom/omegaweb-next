import PickedValue from '@/components/UI/PickedValue'
import type { SelectableCompany } from '@/contexts/CompanySelection'
import type { ReactNode } from 'react'

type PropTypes = {
    label: string,
    company: SelectableCompany | null,
    /** What stands in place of the name while no company is picked. */
    none: string,
    /** Whether a company is still to be picked, which marks the box. */
    missing?: boolean,
    /** What is done with the company from here, such as the buttons that change it. */
    children?: ReactNode,
}

/** The company picked in a field of a form, by its name under the field's label. */
export default function SelectedCompany({ label, company, none, missing, children }: PropTypes) {
    return <PickedValue label={label} value={company?.name ?? null} empty={none} missing={missing}>{children}</PickedValue>
}

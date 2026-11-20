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
export default function SelectedCompany({ label, company, none, missing = false, children }: PropTypes) {
    return (
        <div
            className={`
                flex flex-col gap-1 w-full py-2 px-4 border-2 rounded-inner bg-base-200
                ${missing ? 'border-[color-mix(in_srgb,var(--color-warning),transparent_60%)]' : 'border-transparent'}
            `}
        >
            <span className="text-[length:calc(var(--text-s)*0.85)] text-base-content/80">{label}</span>
            <span className={`
                text-m leading-[calc(var(--text-m)*1.25)] truncate
                ${
        company ? 'text-base-content' : 'text-base-content/80 italic'
        }
            `}>{company?.name ?? none}</span>
            {children}
        </div>
    )
}

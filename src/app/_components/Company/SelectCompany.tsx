'use client'
import { CompanySelectionContext } from '@/contexts/CompanySelection'
import { faCheck } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { useContext } from 'react'
import type { SelectableCompany } from '@/contexts/CompanySelection'

type PropTypes = {
    company: SelectableCompany
}

/**
 * Component used in Company. If rendered inside CompanySelectionProvider, it will allow the user to select a company.
 * @param company The company to select when the button is clicked.
 */
export default function SelectCompany({ company }: PropTypes) {
    const companyCtx = useContext(CompanySelectionContext)
    if (!companyCtx) return <></>
    const isSelected = companyCtx.selectedCompany?.id === company.id
    return (
        <>
            <button
                type="button"
                className="opacity-0 size-full absolute top-0 left-0 z-1"
                aria-label={`Velg ${company.name}`}
                aria-pressed={isSelected}
                onClick={() => {
                    if (isSelected) {
                        companyCtx.setSelectedCompany(null)
                        return
                    }
                    companyCtx.setSelectedCompany(company)
                }}
            />
            <div className={`
                absolute top-0 right-0 size-[1.5em] rounded-full flex justify-center items-center
                ${isSelected ? 'bg-primary text-primary-content' : 'bg-base-200'}
            `}>
                <FontAwesomeIcon icon={faCheck} />
            </div>
        </>
    )
}

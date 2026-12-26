'use client'
import SelectedCompany from '@/components/Company/SelectedCompany'
import { Form } from '@/components/Form/Form'
import { CompanySelectionContext } from '@/contexts/CompanySelection'
import { useContext, useLayoutEffect } from 'react'
import type { ComponentProps } from 'react'

/** The kinds of the job ad forms beside every kind a form has: the company picked in `CompanyChooser` beside the form. */
export const jobAdKinds = {
    ...Form.kinds,
    selectedCompany: Form.defineKind.controlled<SelectedCompanySpec>(undefined, CompanyPickedBeside),
}

export type SelectedCompanySpec = { writes: number, props: Record<never, never> }

type PropTypes = ComponentProps<Parameters<typeof Form.defineKind.controlled<SelectedCompanySpec>>[1]>

/**
 * The company picked in the CompanySelectionContext, which it writes to the form as the company's id, and
 * nothing when none is picked.
 */
function CompanyPickedBeside({ label, field }: PropTypes) {
    const companyCtx = useContext(CompanySelectionContext)
    const company = companyCtx?.selectedCompany ?? null
    const companyId = company?.id

    useLayoutEffect(() => {
        if (field.value !== companyId) field.set(companyId)
    }, [field, companyId])

    if (!companyCtx) {
        throw new Error('CompanySelectionContext eller companyPaging er ikke definert')
    }

    return <SelectedCompany label={label} company={company} none="Velg en bedrift i listen" missing={!company} />
}

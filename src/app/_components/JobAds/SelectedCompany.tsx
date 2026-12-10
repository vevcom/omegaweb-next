'use client'
import { CompanySelectionContext } from '@/contexts/CompanySelection'
import { useContext, useLayoutEffect } from 'react'
import type { Form } from '@/components/Form/Declared/Form'
import type { SelectedCompanySpec } from './JobAdKinds'
import type { ComponentProps } from 'react'

type PropTypes = ComponentProps<Parameters<typeof Form.defineKind.controlled<SelectedCompanySpec>>[1]>

/**
 * The company picked in the CompanySelectionContext, which it writes to the form as the company's id, and
 * nothing when none is picked.
 */
export default function SelectedCompany({ label, field }: PropTypes) {
    const companyCtx = useContext(CompanySelectionContext)
    const company = companyCtx?.selectedCompany ?? null
    const companyId = company?.id

    useLayoutEffect(() => {
        if (field.value !== companyId) field.set(companyId)
    }, [field, companyId])

    if (!companyCtx) {
        throw new Error('CompanySelectionContext eller companyPaging er ikke definert')
    }

    return (
        <div
            className={`
                flex flex-col gap-1 w-full py-2 px-4 border-2 rounded-inner bg-base-200
                ${company ? 'border-transparent' : 'border-[color-mix(in_srgb,var(--color-warning),transparent_60%)]'}
            `}
        >
            <span className="text-[length:calc(var(--text-s)*0.85)] text-base-content/80">{label}</span>
            <span className={`
                text-m leading-[calc(var(--text-m)*1.25)] truncate
                ${
        company ? 'text-base-content' : 'text-base-content/80 italic'
        }
            `}>{company ? company.name : 'Velg en bedrift i listen'}</span>
        </div>
    )
}

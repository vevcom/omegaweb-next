'use client'
import SelectedCompany from './SelectedCompany'
import { Form } from '@/components/Form/Declared/BoundForm'

/** The kinds of the job ad forms beside every kind a form has: the company picked in `CompanyChooser` beside the form. */
export const jobAdKinds = {
    ...Form.kinds,
    selectedCompany: Form.defineKind.controlled<SelectedCompanySpec>(undefined, SelectedCompany),
}

export type SelectedCompanySpec = { writes: number, props: Record<never, never> }

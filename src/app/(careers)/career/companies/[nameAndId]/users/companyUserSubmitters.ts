'use client'
import { Form } from '@/components/Form/Declared/Form'
import { companyUserCapabilities } from '@/capabilities/careers/companies/users/capabilities'
import type { AppHref } from '@/lib/sites/href'

export const { Submitter: CreateCompanyUserSubmitter, Field: CreateCompanyUserField } = Form.Submitter({
    capability: companyUserCapabilities.create,
})

export const { Submitter: UpdateCompanyUserSubmitter, Field: UpdateCompanyUserField } = Form.Submitter({
    capability: companyUserCapabilities.update,
})

export const { Submitter: UpdateCompanyUserRoleSubmitter, Field: UpdateCompanyUserRoleField } = Form.Submitter({
    capability: companyUserCapabilities.updateRole,
})

export const { Submitter: DestroyCompanyUserSubmitter } = Form.Submitter({
    capability: companyUserCapabilities.destroy,
    navigateOnSuccess: (saved, usersHref: AppHref) => usersHref,
})

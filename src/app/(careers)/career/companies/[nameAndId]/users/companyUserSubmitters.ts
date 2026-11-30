'use client'
import { Form } from '@/components/Form/Declared/Form'
import { companyUserCapabilities } from '@/capabilities/careers/companies/users/capabilities'
import type { AppHref } from '@/lib/sites/href'

export const [CreateCompanyUserSubmitter, CreateCompanyUserField] = Form.Submitter({
    capability: companyUserCapabilities.create,
})

export const [UpdateCompanyUserSubmitter, UpdateCompanyUserField] = Form.Submitter({
    capability: companyUserCapabilities.update,
})

export const [UpdateCompanyUserRoleSubmitter, UpdateCompanyUserRoleField] = Form.Submitter({
    capability: companyUserCapabilities.updateRole,
})

export const [DestroyCompanyUserSubmitter] = Form.Submitter({
    capability: companyUserCapabilities.destroy,
    navigateOnSuccess: (saved, usersHref: AppHref) => usersHref,
})

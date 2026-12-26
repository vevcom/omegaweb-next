'use server'
import { companyUserOperations } from '@/services/careers/companies/users/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const createCompanyUserAction = makeAction(companyUserOperations.create)
export const updateCompanyUserAction = makeAction(companyUserOperations.update)
export const updateCompanyUserRoleAction = makeAction(companyUserOperations.updateRole)
export const destroyCompanyUserAction = makeAction(companyUserOperations.destroy)

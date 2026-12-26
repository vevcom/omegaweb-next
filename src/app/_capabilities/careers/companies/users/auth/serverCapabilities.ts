import '@ow-server-only'
import { companyUserAuthCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { companyUserAuthOperations } from '@/services/careers/companies/users/auth/operations'

export const companyUserAuthServerCapabilities = ServerCapabilities.from(
    companyUserAuthCapabilities,
    companyUserAuthOperations,
)

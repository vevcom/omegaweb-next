import '@ow-server-only'
import { companyUserCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { companyUserOperations } from '@/services/careers/companies/users/operations'

export const companyUserServerCapabilities = ServerCapabilities.from(companyUserCapabilities, companyUserOperations)

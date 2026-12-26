import '@ow-server-only'
import { companyCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { companyOperations } from '@/services/careers/companies/operations'

export const companyServerCapabilities = ServerCapabilities.from(companyCapabilities, {
    ...companyOperations,
    search: companyOperations.search(),
})

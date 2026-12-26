import '@ow-server-only'
import { jobAdCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { jobAdOperations } from '@/services/careers/jobAds/operations'

export const jobAdServerCapabilities = ServerCapabilities.from(jobAdCapabilities, {
    ...jobAdOperations,
    search: undefined,
})

import '@ow-server-only'
import { admissionCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { admissionOperations } from '@/services/admission/operations'

export const admissionServerCapabilities = ServerCapabilities.from(admissionCapabilities, admissionOperations)

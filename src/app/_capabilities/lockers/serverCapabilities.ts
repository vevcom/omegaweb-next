import '@ow-server-only'
import { lockerCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { lockerOperations } from '@/services/lockers/operations'

export const lockerServerCapabilities = ServerCapabilities.from(lockerCapabilities, lockerOperations)

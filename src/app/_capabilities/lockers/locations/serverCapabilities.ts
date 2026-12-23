import '@ow-server-only'
import { lockerLocationCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { lockerLocationOperations } from '@/services/lockers/locations/operations'

export const lockerLocationServerCapabilities = ServerCapabilities.from(
    lockerLocationCapabilities,
    lockerLocationOperations,
)

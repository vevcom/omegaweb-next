import '@ow-server-only'
import { classCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { classOperations } from '@/services/groups/classes/operations'

export const classServerCapabilities = ServerCapabilities.from(classCapabilities, {
    ...classOperations,
    groupType: classOperations,
})

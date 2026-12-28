import '@ow-server-only'
import { versionsOperations } from './operations'
import { defineStatus } from '@vevcom/status'

export const versionStatus = defineStatus({ name: 'version', title: 'Versjon', access: 'open' }, {
    type: 'info',
    read: async () => {
        const current = await versionsOperations.readCurrent.internalCall({})
        return { facts: { version: current?.version ?? null } }
    },
})

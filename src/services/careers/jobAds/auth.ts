import type { SpecialChannelAccess } from '@/services/notifications/channels/specialAccess'

export const newJobAdChannelAccess = { permission: 'JOBAD_USE' } as const satisfies SpecialChannelAccess

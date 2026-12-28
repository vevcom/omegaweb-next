'use client'
import { channelVisibility } from './channelVisibility'
import { permissionConfig } from '@/services/permissions/constants'
import type { StatedChannelAccess } from '@/services/notifications/channels/types'

/** Who has access to a special or a manual channel, in words. */
export default function ChannelAccess({ access }: { access: StatedChannelAccess }) {
    if (access === 'EVERY_USER') return 'Alle brukere'
    if ('permission' in access) return `De med tilgangen «${permissionConfig[access.permission].name}»`
    return <channelVisibility.Description visibility={access.visibility} />
}

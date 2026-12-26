'use client'
import { revueFrontpageCapabilities } from '@/capabilities/revue/frontpage/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const revueFrontpageClientCapabilities = ClientCapabilities.from(revueFrontpageCapabilities)

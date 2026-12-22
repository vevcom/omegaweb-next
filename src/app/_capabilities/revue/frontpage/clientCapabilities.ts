'use client'
import { revueFrontpageCapabilities } from '@/capabilities/revue/frontpage/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const revueFrontpageClientCapabilities = ClientCapabilities.from(revueFrontpageCapabilities)

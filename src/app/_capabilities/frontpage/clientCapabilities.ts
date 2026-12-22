'use client'
import { frontpageCapabilities } from '@/capabilities/frontpage/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const frontpageClientCapabilities = ClientCapabilities.from(frontpageCapabilities)

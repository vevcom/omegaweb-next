'use client'
import { frontpageCapabilities } from '@/capabilities/frontpage/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const frontpageClientCapabilities = ClientCapabilities.from(frontpageCapabilities)

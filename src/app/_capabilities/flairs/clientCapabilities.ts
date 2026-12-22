'use client'
import { flairCapabilities } from '@/capabilities/flairs/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const flairClientCapabilities = ClientCapabilities.from(flairCapabilities)

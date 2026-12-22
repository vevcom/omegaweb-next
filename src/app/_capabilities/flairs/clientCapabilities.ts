'use client'
import { flairCapabilities } from '@/capabilities/flairs/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const flairClientCapabilities = ClientCapabilities.from(flairCapabilities)

'use client'
import { revueCapabilities } from '@/capabilities/revue/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const revueClientCapabilities = ClientCapabilities.from(revueCapabilities)

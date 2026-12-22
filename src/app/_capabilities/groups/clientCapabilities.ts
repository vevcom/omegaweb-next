'use client'
import { groupCapabilities } from '@/capabilities/groups/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const groupClientCapabilities = ClientCapabilities.from(groupCapabilities)

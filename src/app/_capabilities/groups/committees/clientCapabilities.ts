'use client'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const committeeClientCapabilities = ClientCapabilities.from(committeeCapabilities)

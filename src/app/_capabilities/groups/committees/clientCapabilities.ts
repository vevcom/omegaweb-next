'use client'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const committeeClientCapabilities = ClientCapabilities.from(committeeCapabilities)

'use client'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const userClientCapabilities = ClientCapabilities.from(userCapabilities)

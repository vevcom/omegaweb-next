'use client'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const userClientCapabilities = ClientCapabilities.from(userCapabilities)

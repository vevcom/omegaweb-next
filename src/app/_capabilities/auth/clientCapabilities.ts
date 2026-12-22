'use client'
import { authCapabilities } from '@/capabilities/auth/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const authClientCapabilities = ClientCapabilities.from(authCapabilities)

'use client'
import { authCapabilities } from '@/capabilities/auth/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const authClientCapabilities = ClientCapabilities.from(authCapabilities)

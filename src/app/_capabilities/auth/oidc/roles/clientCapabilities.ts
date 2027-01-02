'use client'
import { oidcRoleCapabilities } from './capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const oidcRoleClientCapabilities = ClientCapabilities.from(oidcRoleCapabilities)

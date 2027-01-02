'use client'
import { statusOidcRoleCapabilities } from './capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const statusOidcRoleClientCapabilities = ClientCapabilities.from(statusOidcRoleCapabilities)

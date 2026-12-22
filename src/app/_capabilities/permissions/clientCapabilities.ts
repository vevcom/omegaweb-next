'use client'
import { permissionCapabilities } from '@/capabilities/permissions/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const permissionClientCapabilities = ClientCapabilities.from(permissionCapabilities)

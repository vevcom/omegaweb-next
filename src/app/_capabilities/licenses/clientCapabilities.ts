'use client'
import { licenseCapabilities } from '@/capabilities/licenses/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const licenseClientCapabilities = ClientCapabilities.from(licenseCapabilities)

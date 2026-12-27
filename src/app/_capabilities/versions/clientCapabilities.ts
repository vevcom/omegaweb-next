'use client'
import { versionsCapabilities } from '@/capabilities/versions/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const versionsClientCapabilities = ClientCapabilities.from(versionsCapabilities)

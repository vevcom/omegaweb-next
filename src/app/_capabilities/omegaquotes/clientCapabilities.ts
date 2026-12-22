'use client'
import { omegaquoteCapabilities } from '@/capabilities/omegaquotes/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const omegaquoteClientCapabilities = ClientCapabilities.from(omegaquoteCapabilities)

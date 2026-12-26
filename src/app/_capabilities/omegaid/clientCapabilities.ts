'use client'
import { omegaIdCapabilities } from '@/capabilities/omegaid/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const omegaIdClientCapabilities = ClientCapabilities.from(omegaIdCapabilities)

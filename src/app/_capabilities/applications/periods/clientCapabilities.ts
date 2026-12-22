'use client'
import { applicationPeriodCapabilities } from '@/capabilities/applications/periods/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const applicationPeriodClientCapabilities = ClientCapabilities.from(applicationPeriodCapabilities)

'use client'
import { reportCapabilities } from '@/capabilities/report/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const reportClientCapabilities = ClientCapabilities.from(reportCapabilities)

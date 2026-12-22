'use client'
import { reportCapabilities } from '@/capabilities/report/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const reportClientCapabilities = ClientCapabilities.from(reportCapabilities)

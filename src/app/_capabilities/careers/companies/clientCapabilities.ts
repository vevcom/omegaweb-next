'use client'
import { companyCapabilities } from '@/capabilities/careers/companies/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const companyClientCapabilities = ClientCapabilities.from(companyCapabilities)

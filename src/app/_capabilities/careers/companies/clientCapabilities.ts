'use client'
import { companyCapabilities } from '@/capabilities/careers/companies/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const companyClientCapabilities = ClientCapabilities.from(companyCapabilities)

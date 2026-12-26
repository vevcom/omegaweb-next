'use client'
import { companyUserAuthCapabilities } from '@/capabilities/careers/companies/users/auth/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const companyUserAuthClientCapabilities = ClientCapabilities.from(companyUserAuthCapabilities)

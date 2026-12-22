'use client'
import { companyUserAuthCapabilities } from '@/capabilities/careers/companies/users/auth/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const companyUserAuthClientCapabilities = ClientCapabilities.from(companyUserAuthCapabilities)

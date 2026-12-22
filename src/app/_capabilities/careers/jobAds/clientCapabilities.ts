'use client'
import { jobAdCapabilities } from '@/capabilities/careers/jobAds/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const jobAdClientCapabilities = ClientCapabilities.from(jobAdCapabilities)

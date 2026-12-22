'use client'
import { jobAdCapabilities } from '@/capabilities/careers/jobAds/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const jobAdClientCapabilities = ClientCapabilities.from(jobAdCapabilities)

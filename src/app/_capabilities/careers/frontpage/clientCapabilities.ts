'use client'
import { careersFrontpageCapabilities } from '@/capabilities/careers/frontpage/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const careersFrontpageClientCapabilities = ClientCapabilities.from(careersFrontpageCapabilities)

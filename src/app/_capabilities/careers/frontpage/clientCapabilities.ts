'use client'
import { careersFrontpageCapabilities } from '@/capabilities/careers/frontpage/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const careersFrontpageClientCapabilities = ClientCapabilities.from(careersFrontpageCapabilities)

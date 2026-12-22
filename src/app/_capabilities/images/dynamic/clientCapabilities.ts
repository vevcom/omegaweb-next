'use client'
import { dynamicImageCapabilities } from '@/capabilities/images/dynamic/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const dynamicImageClientCapabilities = ClientCapabilities.from(dynamicImageCapabilities)

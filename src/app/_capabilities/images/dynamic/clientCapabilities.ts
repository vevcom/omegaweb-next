'use client'
import { dynamicImageCapabilities } from '@/capabilities/images/dynamic/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const dynamicImageClientCapabilities = ClientCapabilities.from(dynamicImageCapabilities)

'use client'
import { careersSearchCapabilities } from '@/capabilities/careers/search/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const careersSearchClientCapabilities = ClientCapabilities.from(careersSearchCapabilities)

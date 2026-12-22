'use client'
import { careersSearchCapabilities } from '@/capabilities/careers/search/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const careersSearchClientCapabilities = ClientCapabilities.from(careersSearchCapabilities)

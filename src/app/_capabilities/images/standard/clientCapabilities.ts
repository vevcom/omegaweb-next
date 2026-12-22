'use client'
import { standardImageCollectionCapabilities } from '@/capabilities/images/standard/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const standardImageCollectionClientCapabilities = ClientCapabilities.from(standardImageCollectionCapabilities)

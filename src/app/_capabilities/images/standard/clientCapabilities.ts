'use client'
import { standardImageCollectionCapabilities } from '@/capabilities/images/standard/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const standardImageCollectionClientCapabilities = ClientCapabilities.from(standardImageCollectionCapabilities)

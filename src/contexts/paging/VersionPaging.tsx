'use client'
import { PagingContext } from './PagingContext'
import { versionsClientCapabilities } from '@/capabilities/versions/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const VersionPaging = PagingContext.fromCapability({
    capability: ClientCapabilities.under(versionsClientCapabilities, 'readPage'),
    getCursor: ({ lastElement }) => ({ version: lastElement.version }),
})

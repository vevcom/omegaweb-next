'use client'
import { PagingContext } from './PagingContext'
import { permissionClientCapabilities } from '@/capabilities/permissions/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const PermissionMatrixPaging = PagingContext.fromCapability({
    capability: ClientCapabilities.under(permissionClientCapabilities, 'readPermissionMatrixPage'),
    getCursor: ({ lastElement }) => ({ groupId: lastElement.id }),
})

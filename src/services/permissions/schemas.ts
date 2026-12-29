import { texts } from './texts'
import { permissionsAllowedAsDefault } from './constants'
import { issueMessage } from '@/lib/fields/issueMessage'
import { Permission } from '@/prisma-generated-pn-types'
import { z } from 'zod'

export const permissionDataFieldSchemas = z.object({
    permissions: z.nativeEnum(Permission).array(),
    value: z.boolean(),
})

export const permissionParamsFieldSchemas = z.object({
    userId: z.number(),
    groupId: z.number(),
    permission: z.nativeEnum(Permission),
})

export const allAllowedAsDefault = ({ permissions }: { permissions: Permission[] }) =>
    permissions.every(permission => permissionsAllowedAsDefault().includes(permission))

export const allAllowedAsDefaultMessage = issueMessage(texts.notAllowedAsDefault)

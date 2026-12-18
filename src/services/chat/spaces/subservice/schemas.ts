import { ChatSpacePurpose } from '@/prisma-generated-pn/enums'
import { z } from 'zod'

export const chatSpaceDataFieldSchemas = z.object({
    name: z.string().trim().min(1).max(50),
    userIds: z.number().array(),
    isPrivate: z.boolean(),
})

export const chatSpaceParamsFieldSchemas = z.object({
    spaceId: z.coerce.number().min(1),
    roomId: z.coerce.number().min(1),
    purpose: z.nativeEnum(ChatSpacePurpose),
})

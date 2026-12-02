import { declaredImageDataFieldSchemas } from '@/services/images/subservice/schemas'
import { z } from 'zod'

export const committeeDataFieldSchemas = z.object({
    name: z.string().max(32).trim().min(1),
    shortName: z.string().max(32).trim().min(1),
    committeeIds: z.number().array(),
}).merge(declaredImageDataFieldSchemas.pick({
    imageName: true,
    imageAlt: true,
    imageFile: true,
    imageLicenseId: true,
    imageCredit: true,
}))

export const committeeParamsFieldSchemas = z.object({
    id: z.number(),
    shortName: z.string(),
    groupId: z.number(),
})

import { internalPathMessage, isInternalPath } from '@/lib/fields/safeLink'
import { visibilityRequirementsSchema } from '@/services/visibility/schemas'
import { Permission } from '@/prisma-generated-pn/enums'
import { z } from 'zod'

export const notificationMethodSchema = z.object({
    email: z.boolean(),
    emailWeekly: z.boolean(),
    push: z.boolean(),
})

const audienceFieldSchemas = z.object({
    userIds: z.number().array().optional(),
    permission: z.nativeEnum(Permission).optional(),
    canRegisterForEventId: z.number().optional(),
    registeredForEventId: z.number().optional(),
})

export const notificationChannelDataFieldSchemas = z.object({
    name: z.string().min(2),
    description: z.string(),
    parentId: z.number().min(1),
    mailAliasId: z.number().min(1),
    availableMethods: notificationMethodSchema,
    title: z.string().min(2),
    message: z.string().min(10),
    url: z.string().trim().max(2048)
        .refine(url => !url || isInternalPath(url), internalPathMessage)
        .transform(url => url || undefined)
        .optional(),
    // Who the notification is for, on top of being subscribed to its channel. Each given part narrows it.
    audience: z.union([
        audienceFieldSchemas.extend({
            visibilityId: z.number().optional(),
            requirements: z.undefined().optional(),
        }),
        audienceFieldSchemas.extend({
            visibilityId: z.undefined().optional(),
            requirements: visibilityRequirementsSchema.refine(
                requirements => requirements.every(requirement => requirement.conditions.length > 0),
                'Hvert krav til mottakerne må ha minst én gruppe',
            ),
        }),
    ]).optional(),
})

export const notificationChannelParamsFieldSchemas = z.object({
    id: z.number(),
    channelId: z.number().min(1),
})

const dataFieldSchemas = notificationChannelDataFieldSchemas

export const notificationChannelSchemas = {
    data: {
        create: dataFieldSchemas.pick({
            name: true,
            description: true,
            parentId: true,
            availableMethods: true,
        }),
        createAsConfigured: dataFieldSchemas.pick({ name: true }).extend({
            parentId: dataFieldSchemas.shape.parentId.optional(),
        }),
        update: dataFieldSchemas.pick({
            name: true,
            description: true,
            parentId: true,
            mailAliasId: true,
            availableMethods: true,
        }),
        createNotification: dataFieldSchemas.pick({
            title: true,
            message: true,
            url: true,
            audience: true,
        }),
    },
    params: {
        update: notificationChannelParamsFieldSchemas.pick({
            id: true,
        }),
        destroy: notificationChannelParamsFieldSchemas.pick({
            id: true,
        }),
        createNotification: notificationChannelParamsFieldSchemas.pick({
            channelId: true,
        }),
    },
}

import { profileImageExtensions } from './constants'
import { imageFileSchemaOf } from '@/services/images/subservice/schemas'
import { readPageInputSchemaObject } from '@/lib/paging/schema'
import { Sex, RelationshipStatus, Theme } from '@/prisma-generated-pn/enums'
import { siteNameSchema } from '@/lib/sites/site'
import { unreachableUsernames } from '@/lib/sites/userPath'
import { z } from 'zod'

const acceptTermsMessage = 'Du må godta vilkårene for å bruke siden.'

export const userDataFieldSchemas = z.object({
    username: z.string().max(50).min(2).toLowerCase()
        .refine(username => !unreachableUsernames.includes(username), 'Brukernavnet er reservert, velg et annet'),
    sex: z.nativeEnum(Sex).optional().nullable(),
    email: z.string().trim().toLowerCase()
        .max(200)
        .min(2)
        .email(),
    emailVerified: z.string().datetime({}).optional().nullable(),
    mobile: z.string().regex(/^\+?\d{4,20}$/, { message: 'Skriv kun tall, uten mellomrom.' }),
    firstname: z.string().max(50).min(2),
    lastname: z.string().max(50).min(2),
    allergies: z.string().max(150, 'Maks lengde er 150 tegn').optional().nullable(),
    relationshipStatusText: z.string().max(150, 'Maks lengde er 150 tegn').optional(),
    relationshipStatus: z.nativeEnum(RelationshipStatus).optional(),
    theme: z.nativeEnum(Theme),
    password: z.string().max(50, 'Maks lengde er 50 tegn').min(12, {
        // eslint-disable-next-line
        message: 'Passordet må ha minst 12 tegn, en stor og en liten bokstav, et tall, en rune, to emojier, en musikknote, en magisk sopp og en dråpe smørekopp-blod (avsky).'
    }),
    confirmPassword: z.string().max(50, 'Maks lengde er 50 tegn').min(12, 'Minimum lengde er 12 tegn'),
    currentPassword: z.string().max(50).optional(),
    imageConsent: z.boolean().optional(),
    imageFile: imageFileSchemaOf(profileImageExtensions),
    acceptedTerms: z.boolean({ required_error: acceptTermsMessage }).refine(value => value, acceptTermsMessage),
    // Whatever the card reader gives, as is: it is only ever compared to what the reader gives later.
    studentCard: z.string().trim().min(1).max(100),
})

const groupFilter = z.object({
    groupOrder: z.union([z.number(), z.literal('ACTIVE')]),
    groupId: z.number()
})

export const userParamsFieldSchemas = z.object({
    id: z.number(),
    site: siteNameSchema,
    userId: z.number(),
    username: z.string(),
    firstname: z.string(),
    lastname: z.string(),
    email: z.string().trim().toLowerCase(),
    studentCard: z.string(),
    partOfName: z.string().max(100, 'Maks lengde er 100 tegn'),
    groups: z.array(groupFilter),
    selectedGroup: groupFilter.nullable().optional(),
    sort: z.object({
        field: z.enum(['name', 'username']),
        direction: z.enum(['asc', 'desc']),
    }).optional(),
    withChatAccount: z.boolean(),
})

const passwordsMatch = (data: { password?: string, confirmPassword?: string }) => data.password === data.confirmPassword
const passwordsMatchMessage = 'Passordene må være like'

export const userLookupParamsSchema = userParamsFieldSchemas.pick({
    username: true,
    id: true,
    email: true,
    studentCard: true,
}).partial()

export const userReadBasicParamsSchema = userParamsFieldSchemas.pick({
    username: true,
    id: true,
}).partial()

export const userReadPageParamsSchema = readPageInputSchemaObject(
    userParamsFieldSchemas.pick({
        lastname: true,
        firstname: true,
        username: true,
    }),
    userParamsFieldSchemas.pick({
        partOfName: true,
        groups: true,
        selectedGroup: true,
        sort: true,
    })
)

export const userPasswordSchema = userDataFieldSchemas.pick({
    password: true,
    confirmPassword: true,
}).refine(passwordsMatch, passwordsMatchMessage)

// The email a verification mail is sent to, validated by sendVerifyEmail.
export const userEmailSchema = userDataFieldSchemas.pick({
    email: true,
})

export const userRegisterDataSchema = userDataFieldSchemas.pick({
    allergies: true,
    password: true,
    confirmPassword: true,
    sex: true,
    imageConsent: true,
    acceptedTerms: true,
}).refine(passwordsMatch, passwordsMatchMessage)

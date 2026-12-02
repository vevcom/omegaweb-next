import { maxOmbulFileSize, ombulFileExtensions, ombulFileSizeMb } from './constants'
import { declaredImageDataFieldSchemas, imageFileSchema } from '@/services/images/subservice/schemas'
import { z } from 'zod'

const yearMessage = 'Må være mellom 1919 og nåværende år'

export const ombulDataFieldSchemas = z.object({
    // With no file picked the message is the store's for a file of another type.
    ombulFile: z.instanceof(File, { message: `Filtypen må være en av ${ombulFileExtensions.join(', ')}` }).refine(
        file => file.size < maxOmbulFileSize, `Filen må være mindre enn ${ombulFileSizeMb} MB`
    ),
    ombulCoverImage: imageFileSchema,
    year: z.number({ required_error: yearMessage }).int()
        .refine(val => val >= 1919 && val <= (new Date()).getUTCFullYear(), yearMessage)
        .nullable()
        .refine((val): val is number => val !== null, yearMessage),
    // A new ombul given none gets the next number of its year.
    issueNumber: z.number().nullish().refine(val =>
        typeof val !== 'number' || val <= 30, 'Maks 30'
    ),
    name: z.string().min(2, 'Minimum lengde er 2').max(25, 'Maks lengde er 25').trim(),
    description: z.string()
        .trim()
        .max(100, 'Maks lengde er 100')
        .refine(description => description.length !== 1, 'Minimum lengde er 2')
        .transform(description => description || null),
}).merge(declaredImageDataFieldSchemas.pick({
    imageName: true,
    imageAlt: true,
    imageFile: true,
    imageLicenseId: true,
    imageCredit: true,
}))

export const ombulParamsFieldSchemas = z.object({
    id: z.number(),
    ombulId: z.number(),
})

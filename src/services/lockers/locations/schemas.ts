import { texts } from './texts'
import { issueMessage } from '@/lib/fields/issueMessage'
import { Zpn } from '@/lib/fields/zpn'
import { texts as lockerTexts } from '@/services/lockers/texts'
import { z } from 'zod'

export const lockerLocationDataFieldSchemas = z.object({
    building: z.string().trim().min(1),
    floor: Zpn.requiredNumber(
        z.number({ required_error: issueMessage(lockerTexts.floorRequired) }).int(issueMessage(texts.floorIsInteger)),
        issueMessage(lockerTexts.floorRequired),
    ),
})

export const lockerLocationParamsFieldSchemas = z.object({
    id: z.number(),
})

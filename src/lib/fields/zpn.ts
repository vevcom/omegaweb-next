import { maxId } from './id'
import { requiredMessage } from './norwegianErrorMap'
import { dateMatchCron } from '@/lib/dates/cron'
import { z } from 'zod'

export namespace Zpn {
    /** The id of a row, so that a number no row can have is refused before the database is asked. */
    export const id = () => z.number().int().positive().max(maxId)

    /** One left out, what is no date and a date that is no instant, which an emptied date field writes, are told alike. */
    export const date = ({ label }: { label: string }) => z.date({ errorMap: () => ({ message: `${label} er ugyldig` }) })

    /**
     * A date that may be no instant, such as an emptied date field writes, for a field checked only when
     * it is used. Such a date has no JSON, so an action is sent null for it.
     */
    export const anyDate = ({ label }: { label: string }) =>
        z.custom<Date>(value => value instanceof Date, { message: `${label} er ugyldig` }).nullish()

    /** A number a form requires. An emptied number field writes null, which is refused last, with `message`. */
    export const requiredNumber = (number: z.ZodType<number>, message = requiredMessage) =>
        number.nullable().refine((value): value is number => value !== null, message)

    export const simpleCronExpression = () => z.string().superRefine((inp, ctx) => {
        try {
            dateMatchCron(new Date(), inp)
        } catch (e) {
            if (e instanceof Error) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: e.message,
                })
            } else {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: 'En uventet feil oppsto under tolking av cron-uttrykket.',
                })
            }
        }
    })

    /** The value of a colour input, `#rrggbb`, in lower case whatever case it is written in. */
    export const hexColor = () => z.string().regex(
        /^#[0-9A-Fa-f]{6}$/, 'Farge må være en gyldig hex-farge'
    ).transform(
        value => value.toLowerCase()
    )

    /** A colour as the colour kind of a declared form writes it, each channel from 0 to 255. */
    export const rgbColor = () => z.object({
        red: z.number().int().min(0).max(255),
        green: z.number().int().min(0).max(255),
        blue: z.number().int().min(0).max(255),
    })
}

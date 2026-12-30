import '@ow-server-only'
import { sendMailOperations } from './operations'
import { systemMailInternalContract } from './contract'
import { defineSubOperation } from '@/services/serviceOperation'
import logger from '@/lib/logger'
import type { sendMailDataFieldSchemas } from './schemas'
import type { z } from 'zod'

type SystemMail<About extends z.ZodType<object>> = {
    /** What the mail is about, which its operations take as their data. */
    about: About,
    /** Whom the mail is to, and what it says. */
    compose: (about: z.infer<About>) => Pick<z.input<typeof sendMailDataFieldSchemas>, 'to' | 'subject' | 'body'>,
}

type UnloggedSystemMail<About extends z.ZodType<object>> = SystemMail<About> & { logLine?: undefined }

type LoggedSystemMail<About extends z.ZodType<object>> = SystemMail<About> & {
    /** What the log says when the mail is not sent. */
    logLine: (about: z.infer<About>) => string,
}

/**
 * The operations of one system mail: one mail to one address due to some system event, such as a forgotten password.
 * Must not be used as a notification.
 *
 * `send` rejects when the mail cannot be made or the mail server does not take it, for one who is to be told.
 * `sendOrLog` logs that instead, for what stands whether or not the mail is sent, and rejects only data that `about`
 * refuses, as any operation does. Only a mail with a `logLine` has it.
 */
export function implementSystemMail<About extends z.ZodType<object>>(
    mail: LoggedSystemMail<About>,
): ReturnType<typeof loggedOperationsOf<About>>
export function implementSystemMail<About extends z.ZodType<object>>(
    mail: UnloggedSystemMail<About>,
): ReturnType<typeof operationsOf<About>>
export function implementSystemMail<About extends z.ZodType<object>>(
    mail: UnloggedSystemMail<About> | LoggedSystemMail<About>,
) {
    return mail.logLine ? loggedOperationsOf(mail) : operationsOf(mail)
}

function operationsOf<About extends z.ZodType<object>>(mail: SystemMail<About>) {
    return {
        send: defineSubOperation(systemMailInternalContract(mail.about).send, {
            read: false,
            operation: ({ data }) => composeAndSend(mail, data),
        }),
    } as const
}

function loggedOperationsOf<About extends z.ZodType<object>>(mail: LoggedSystemMail<About>) {
    return {
        ...operationsOf(mail),
        sendOrLog: defineSubOperation(systemMailInternalContract(mail.about).sendOrLog, {
            read: false,
            operation: async ({ data }) => {
                try {
                    await composeAndSend(mail, data)
                } catch (error) {
                    logger.error(mail.logLine(data), { error })
                }
            },
        }),
    } as const
}

async function composeAndSend<About extends z.ZodType<object>>({ compose }: SystemMail<About>, about: z.infer<About>) {
    await sendMailOperations.sendSystemMail.internalCall({ data: compose(about) })
}

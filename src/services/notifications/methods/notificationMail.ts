import { notificationMailSchema } from '@/services/mail/send/schemas'
import { wrapInHTML } from '@/lib/email/wrapInHTML'
import { DomainContext } from '@/lib/sites/context'
import { Site } from '@/lib/sites/site'
import { userRoutes } from '@/app/(omegaweb)/users/routes'
import type { OutgoingMail } from '@/lib/smtp/types'
import type { UserBasicWithEmail } from '@/services/users/types'

type NotificationMailContent = {
    from: string,
    subjectFor: (user: UserBasicWithEmail) => string,
    markdownFor: (user: UserBasicWithEmail) => string,
    channelName?: string,
}

type NotificationMail = { isValid: true, mail: OutgoingMail } | { isValid: false, problem: string }

export function notificationMailOf({ from, subjectFor, markdownFor, channelName }: NotificationMailContent) {
    return async (user: UserBasicWithEmail): Promise<NotificationMail> => {
        const parsed = notificationMailSchema.safeParse({
            from,
            to: user.email,
            subject: subjectFor(user),
            text: markdownFor(user),
        })
        if (!parsed.success) return { isValid: false, problem: parsed.error.message }

        const { text, ...head } = parsed.data
        return {
            isValid: true,
            mail: {
                ...head,
                html: await wrapInHTML(user, text, channelName),
                unsubscribe: {
                    url: DomainContext.publicUrl(Site.OMEGAWEB, userRoutes.user(user).notifications.href),
                    comment: 'Varslingsinnstillinger',
                },
            },
        }
    }
}

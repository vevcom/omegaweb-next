import type { Texts } from '@/lib/languages'

export const texts = {
    sendNotification: { nb: 'Send varsel', nn: 'Send varsel', en: 'Send a notification' },
    noChannels: {
        nb: 'Det finnes ingen kanaler å sende varsler i. Lag en under varslingskanaler.',
        nn: 'Det finst ingen kanalar å sende varsel i. Lag ein under varslingskanalar.',
        en: 'There are no channels to send notifications in. Create one under notification channels.',
    },
    channel: { nb: 'Varslingskanal', nn: 'Varslingskanal', en: 'Notification channel' },
} satisfies Texts

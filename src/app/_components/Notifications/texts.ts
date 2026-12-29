import type { Texts } from '@/lib/languages'

export const texts = {
    getTheNotification: { nb: 'får varselet', nn: 'får varselet', en: 'will get the notification' },
    allSubscribers: { nb: 'Alle abonnenter', nn: 'Alle abonnentar', en: 'All subscribers' },

    moreChannels: (count: number) => ({
        nb: `… ${count} ${count === 1 ? 'kanal' : 'kanaler'} til, som ikke vises her`,
        nn: `… ${count} ${count === 1 ? 'kanal' : 'kanalar'} til, som ikkje blir ${count === 1 ? 'vist' : 'viste'} her`,
        en: `… ${count} more ${count === 1 ? 'channel' : 'channels'}, not shown here`,
    }),
    followsChannelAbove: {
        nb: 'Følger kanalen over til du lagrer her.',
        nn: 'Følgjer kanalen over til du lagrar her.',
        en: 'Follows the channel above until you save here.',
    },
    save: { nb: 'Lagre', nn: 'Lagre', en: 'Save' },
    withSubchannels: { nb: 'Med underkanaler', nn: 'Med underkanalar', en: 'With subchannels' },
} satisfies Texts

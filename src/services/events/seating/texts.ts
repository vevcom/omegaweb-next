import type { Texts } from '@/lib/languages'

export const texts = {
    tooManyWishes: (max: number) => ({
        nb: `Du kan ønske deg maks ${max} personer`,
        nn: `Du kan ønske deg maks ${max} personar`,
        en: `You can ask to sit with at most ${max} people`,
    }),
    wishesClosed: {
        nb: 'Fristen for å sende ønsker er ute',
        nn: 'Fristen for å sende ønske er ute',
        en: 'The deadline for sending wishes has passed',
    },
    onlySeatedSendWishes: {
        nb: 'Bare de med plass på arrangementet kan sende ønsker',
        nn: 'Berre dei med plass på arrangementet kan sende ønske',
        en: 'Only those with a place at the event can send wishes',
    },
    onlySeatedWishedFor: {
        nb: 'Du kan bare ønske deg andre med plass på arrangementet',
        nn: 'Du kan berre ønske deg andre med plass på arrangementet',
        en: 'You can only ask to sit with others who have a place at the event',
    },
} satisfies Texts

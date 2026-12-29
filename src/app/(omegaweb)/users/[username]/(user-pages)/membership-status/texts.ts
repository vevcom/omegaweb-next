import type { Texts } from '@/lib/languages'

export const texts = {
    membershipStatus: { nb: 'Medlemsstatus', nn: 'Medlemsstatus', en: 'Membership status' },
    youAreHere: { nb: 'Du er her', nn: 'Du er her', en: 'You are here' },
    moveHere: { nb: 'Flytt hit', nn: 'Flytt hit', en: 'Move here' },
    register: { nb: 'Registrer', nn: 'Registrer', en: 'Register' },
    order: { nb: 'Orden', nn: 'Orden', en: 'Order' },
    membershipIsOfOrder: (order: number) => ({
        nb: `Medlemskapet er uudaf den ${order}´dis orden.`,
        nn: `Medlemskapet er uudaf den ${order}´dis orden.`,
        en: `The membership is uudaf den ${order}´dis orden.`,
    }),
    changeOrder: { nb: 'Endre orden', nn: 'Endre orden', en: 'Change order' },
} satisfies Texts

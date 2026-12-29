import type { Texts } from '@/lib/languages'

export const texts = {
    customerDeleted: {
        nb: 'Stripe-kunden som hører til brukeren, er slettet. Kontakt VevCom.',
        nn: 'Stripe-kunden som høyrer til brukaren, er sletta. Kontakt VevCom.',
        en: 'The Stripe customer belonging to the user has been deleted. Contact VevCom.',
    },
    paymentMethodNotCreated: {
        nb: 'Noe gikk galt ved opprettelse av betalingsmetode.',
        nn: 'Noko gjekk gale då betalingsmetoden skulle opprettast.',
        en: 'Something went wrong when creating the payment method.',
    },
} satisfies Texts

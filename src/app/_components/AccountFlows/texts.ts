import type { Texts } from '@/lib/languages'

export const texts = {
    forgotPassword: { nb: 'Glemt passord', nn: 'Gløymt passord', en: 'Forgotten password' },
    email: { nb: 'E-post', nn: 'E-post', en: 'Email' },
    sendEmail: { nb: 'Send e-post', nn: 'Send e-post', en: 'Send email' },
    resetEmailSentIfFound: (email: string) => ({
        nb: `Hvis e-posten finnes i databasen, har vi sendt en e-post til ${email} med instruksjoner for ` +
            'å nullstille passordet. Det kan ta noen minutter før den kommer fram.',
        nn: `Om e-posten finst i databasen, har vi sendt ein e-post til ${email} med instruksjonar for ` +
            'å nullstille passordet. Det kan ta nokre minutt før han kjem fram.',
        en: `If the email is in our database, we have sent an email to ${email} with instructions for ` +
            'resetting the password. It may take a few minutes to arrive.',
    }),
    password: { nb: 'Passord', nn: 'Passord', en: 'Password' },
    confirmPassword: { nb: 'Bekreft passord', nn: 'Stadfest passord', en: 'Confirm password' },
    confirmYourEmail: {
        nb: 'Bekreft e-postadressen din',
        nn: 'Stadfest e-postadressa di',
        en: 'Confirm your email address',
    },
    confirm: { nb: 'Bekreft', nn: 'Stadfest', en: 'Confirm' },
} satisfies Texts

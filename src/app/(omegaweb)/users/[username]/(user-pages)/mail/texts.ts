import type { Texts } from '@/lib/languages'

export const texts = {
    emailAddress: { nb: 'E-postadresse', nn: 'E-postadresse', en: 'Email address' },
    openMailbox: { nb: 'Åpne postkassen', nn: 'Opne postkassa', en: 'Open the mailbox' },
    mailIsInMailbox: {
        nb: 'E-post til adressen ligger i postkassen din i webmailen, med samme innlogging som her, '
            + 'og du svarer fra adressen der.',
        nn: 'E-post til adressa ligg i postkassa di i webmailen, med same innlogging som her, '
            + 'og du svarer frå adressa der.',
        en: 'Email to the address is in your mailbox in the webmail. You sign in there as you do here, '
            + 'and reply from the address there.',
    },
    copyIsForwardedTo: (email: string) => ({
        nb: `En kopi videresendes til ${email}.`,
        nn: `Ein kopi blir vidaresend til ${email}.`,
        en: `A copy is forwarded to ${email}.`,
    }),
    isNotForwarded: { nb: 'Den videresendes ikke.', nn: 'Han blir ikkje vidaresend.', en: 'It is not forwarded.' },
    mailIsForwardedTo: (email: string) => ({
        nb: `E-post til adressen videresendes til ${email}.`,
        nn: `E-post til adressa blir vidaresend til ${email}.`,
        en: `Email to the address is forwarded to ${email}.`,
    }),
    whatForwardingMeans: (email: string) => ({
        nb: `Med videresending får du også en kopi til ${email}. Uten leser du e-posten bare i postkassen.`,
        nn: `Med vidaresending får du òg ein kopi til ${email}. Utan les du e-posten berre i postkassa.`,
        en: `With forwarding you also get a copy at ${email}. Without it you read the email only in the mailbox.`,
    }),

    aliases: { nb: 'Aliaser', nn: 'Alias', en: 'Aliases' },
    whyAliasesReachYou: {
        nb: 'E-post til disse aliasene når deg, gjennom e-postlistene du og gruppene dine står på.',
        nn: 'E-post til desse aliasa når deg, gjennom e-postlistene du og gruppene dine står på.',
        en: 'Email to these aliases reaches you, through the mailing lists you and your groups are on.',
    },
    // The three are one sentence, with the link to the webmail in the middle.
    aliasesHaveMailboxesIn: {
        nb: 'Hvert alias har en postkasse du leser og svarer fra i',
        nn: 'Kvart alias har ei postkasse du les og svarer frå i',
        en: 'Each alias has a mailbox you read and reply from in',
    },
    theWebmail: { nb: 'webmailen', nn: 'webmailen', en: 'the webmail' },
    besideYourOwn: { nb: ', ved siden av din egen.', nn: ', ved sida av di eiga.', en: ', next to your own.' },
    noAliases: {
        nb: 'Du mottar ikke e-post på noe alias.',
        nn: 'Du får ikkje e-post på noko alias.',
        en: 'You do not receive email on any alias.',
    },
} satisfies Texts

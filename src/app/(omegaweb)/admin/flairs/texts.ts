import type { Texts } from '@/lib/languages'

export const texts = {
    manageFlairs: { nb: 'Administrer flairs', nn: 'Administrer flairs', en: 'Manage flairs' },
    flairWithLowest: { nb: 'Flairen med lavest', nn: 'Flairen med lågast', en: 'The flair with the lowest' },
    rankingInSentence: { nb: 'rangering', nn: 'rangering', en: 'ranking' },
    isShownFirst: {
        nb: 'er den som vises først på brukerens profil, og den som bestemmer fargen på brukerprofilen. '
            + 'Dra i håndtaket for å endre rekkefølgen.',
        nn: 'er den som blir vist først på profilen til brukaren, og den som bestemmer fargen på brukarprofilen. '
            + 'Dra i handtaket for å endre rekkjefølgja.',
        en: "is the one shown first on the user's profile, and the one that decides its colour. "
            + 'Drag the handle to change the order.',
    },

    name: { nb: 'Navn', nn: 'Namn', en: 'Name' },
    colour: { nb: 'Farge', nn: 'Farge', en: 'Colour' },
    image: { nb: 'Bilde', nn: 'Bilete', en: 'Image' },
    imageAlt: {
        nb: 'Alternativ tekst for bilde',
        nn: 'Alternativ tekst for bilete',
        en: 'Alternative text for the image',
    },
    credit: { nb: 'Kreditert', nn: 'Kreditert', en: 'Credited to' },
    license: { nb: 'Lisens', nn: 'Lisens', en: 'Licence' },
    ranking: { nb: 'Rangering', nn: 'Rangering', en: 'Ranking' },
    link: { nb: 'Lenke', nn: 'Lenkje', en: 'Link' },
    edit: { nb: 'Rediger', nn: 'Rediger', en: 'Edit' },

    createNewFlair: { nb: 'Opprett ny flair', nn: 'Opprett ny flair', en: 'Create a new flair' },
    createFlair: { nb: 'Opprett flair', nn: 'Opprett flair', en: 'Create flair' },
    changeImage: { nb: 'Endre bilde', nn: 'Endre bilete', en: 'Change image' },
    changeImageOf: (flairName: string) => ({
        nb: `Endre bilde for ${flairName}`,
        nn: `Endre bilete for ${flairName}`,
        en: `Change the image of ${flairName}`,
    }),
    upload: { nb: 'Last opp', nn: 'Last opp', en: 'Upload' },

    editFlair: (flairName: string) => ({
        nb: `Rediger flair: ${flairName}`,
        nn: `Rediger flair: ${flairName}`,
        en: `Edit flair: ${flairName}`,
    }),
    updateFlair: { nb: 'Oppdater flair', nn: 'Oppdater flair', en: 'Update flair' },
    deleteFlair: { nb: 'Slett flair', nn: 'Slett flair', en: 'Delete flair' },
} satisfies Texts

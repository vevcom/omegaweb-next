import type { Texts } from '@/lib/languages'

export const texts = {
    areYouSure: { nb: 'Er du sikker?', nn: 'Er du sikker?', en: 'Are you sure?' },
    yes: { nb: 'Ja', nn: 'Ja', en: 'Yes' },
    no: { nb: 'Nei', nn: 'Nei', en: 'No' },
    tryAgain: { nb: 'Prøv igjen', nn: 'Prøv igjen', en: 'Try again' },
    search: { nb: 'Søk', nn: 'Søk', en: 'Search' },
    noHits: { nb: 'Ingen treff', nn: 'Ingen treff', en: 'No results' },
    notAccepted: {
        nb: 'Noe her ble ikke godtatt',
        nn: 'Noko her vart ikkje godteke',
        en: 'Something here was not accepted',
    },
    dragToMove: { nb: 'Dra for å flytte', nn: 'Dra for å flytte', en: 'Drag to move' },

    saved: { nb: 'Lagret', nn: 'Lagra', en: 'Saved' },
    notSaved: { nb: 'Ikke lagret', nn: 'Ikkje lagra', en: 'Not saved' },
    saving: { nb: 'Lagrer...', nn: 'Lagrar...', en: 'Saving...' },
    couldNotSave: { nb: 'Kunne ikke lagre', nn: 'Kunne ikkje lagre', en: 'Could not save' },

    filesPicked: (count: number) => ({
        nb: `${count} filer valgt`,
        nn: `${count} filer valde`,
        en: `${count} files selected`,
    }),
    toUpload: (count: number) => ({
        nb: `Til opplasting: ${count} ${count === 1 ? 'fil' : 'filer'}`,
        nn: `Til opplasting: ${count} ${count === 1 ? 'fil' : 'filer'}`,
        en: `To upload: ${count} ${count === 1 ? 'file' : 'files'}`,
    }),
    totalSize: (size: string) => ({
        nb: `Total størrelse: ${size}`,
        nn: `Total storleik: ${size}`,
        en: `Total size: ${size}`,
    }),

    formatting: { nb: 'Formatering', nn: 'Formatering', en: 'Formatting' },
    bold: { nb: 'Fet', nn: 'Feit', en: 'Bold' },
    italic: { nb: 'Kursiv', nn: 'Kursiv', en: 'Italic' },
    heading: { nb: 'Overskrift', nn: 'Overskrift', en: 'Heading' },
    bulletList: { nb: 'Punktliste', nn: 'Punktliste', en: 'Bulleted list' },
    numberedList: { nb: 'Nummerert liste', nn: 'Nummerert liste', en: 'Numbered list' },
    quote: { nb: 'Sitat', nn: 'Sitat', en: 'Quote' },
    link: { nb: 'Lenke', nn: 'Lenkje', en: 'Link' },
    linkAddress: { nb: 'Adressen lenken går til', nn: 'Adressa lenkja går til', en: 'The address the link goes to' },
} satisfies Texts

import type { Texts } from '@/lib/languages'

export const texts = {
    mustPickAdministrators: {
        nb: 'Du må velge hvem som kan administrere butikken',
        nn: 'Du må velje kven som kan administrere butikken',
        en: 'You must choose who can administer the shop',
    },
    groupAccountsOnly: {
        nb: 'En butikk kan bare knyttes til en gruppekonto.',
        nn: 'Ein butikk kan berre knytast til ein gruppekonto.',
        en: 'A shop can only be connected to a group account.',
    },
    priceMissing: {
        nb: 'Produktet har ingen foreslått pris, så prisen må oppgis.',
        nn: 'Produktet har ingen føreslått pris, så prisen må oppgjevast.',
        en: 'The product has no suggested price, so a price must be given.',
    },

    soldElsewhere: {
        nb: 'Produktet selges også i andre butikker, så det endres fra produktkatalogen.',
        nn: 'Produktet blir òg selt i andre butikkar, så det blir endra frå produktkatalogen.',
        en: 'The product is also sold in other shops, so it is changed from the product catalogue.',
    },
    noProductWithBarcode: (barcode: string, shopId: number) => ({
        nb: `Fant ingen vare med strekkode ${barcode} i butikk ${shopId}.`,
        nn: `Fann inga vare med strekkode ${barcode} i butikk ${shopId}.`,
        en: `Found no item with barcode ${barcode} in shop ${shopId}.`,
    }),
    priceTooLow: {
        nb: 'Prisen må være minst 1 kr',
        nn: 'Prisen må vere minst 1 kr',
        en: 'The price must be at least 1 kr',
    },
    nameTooShort: {
        nb: 'Navnet må være minst 3 tegn',
        nn: 'Namnet må vere minst 3 teikn',
        en: 'The name must be at least 3 characters',
    },

    cardOwnerMayNotBuy: {
        nb: 'Eieren av kortet har ikke tilgang til butikken.',
        nn: 'Eigaren av kortet har ikkje tilgang til butikken.',
        en: 'The owner of the card does not have access to the shop.',
    },
    cardWithoutUser: {
        nb: 'Ingen brukere er koblet til studentkortet.',
        nn: 'Ingen brukarar er kopla til studentkortet.',
        en: 'No user is linked to the student card.',
    },
    shopWithoutAccount: {
        nb: 'Denne butikken har ingen tilknyttet konto.',
        nn: 'Denne butikken har ingen tilknytt konto.',
        en: 'This shop has no account connected to it.',
    },
    productsNotSoldHere: {
        nb: 'Noen av produktene selges ikke i denne butikken.',
        nn: 'Nokre av produkta blir ikkje selde i denne butikken.',
        en: 'Some of the products are not sold in this shop.',
    },
    mustPickProduct: {
        nb: 'Du må velge minst ett produkt.',
        nn: 'Du må velje minst eitt produkt.',
        en: 'You must choose at least one product.',
    },
    productRepeated: {
        nb: 'Hvert produkt kan bare stå én gang. Øk antallet i stedet.',
        nn: 'Kvart produkt kan berre stå éin gong. Auk talet i staden.',
        en: 'Each product can only be listed once. Increase the quantity instead.',
    },
} satisfies Texts

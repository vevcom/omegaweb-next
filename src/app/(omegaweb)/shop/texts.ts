import type { Texts } from '@/lib/languages'

export const texts = {
    canShop: { nb: 'kan handle i butikken', nn: 'kan handle i butikken', en: 'can buy from the shop' },
    canAdministrate: { nb: 'kan administrere butikken', nn: 'kan administrere butikken', en: 'can administer the shop' },

    shops: { nb: 'Butikker', nn: 'Butikkar', en: 'Shops' },
    shop: { nb: 'Butikk', nn: 'Butikk', en: 'Shop' },
    products: { nb: 'Produkter', nn: 'Produkt', en: 'Products' },
    product: { nb: 'Produkt', nn: 'Produkt', en: 'Product' },
    name: { nb: 'Navn', nn: 'Namn', en: 'Name' },
    description: { nb: 'Beskrivelse', nn: 'Beskriving', en: 'Description' },
    barcode: { nb: 'Strekkode', nn: 'Strekkode', en: 'Barcode' },
    price: { nb: 'Pris', nn: 'Pris', en: 'Price' },
    suggestedPrice: { nb: 'Foreslått pris', nn: 'Føreslått pris', en: 'Suggested price' },
    active: { nb: 'Aktiv', nn: 'Aktiv', en: 'Active' },
    account: { nb: 'Konto', nn: 'Konto', en: 'Account' },

    noShops: {
        nb: 'Det finnes ingen butikker ennå.',
        nn: 'Det finst ingen butikkar enno.',
        en: 'There are no shops yet.',
    },
    goToShop: { nb: 'Gå til butikken', nn: 'Gå til butikken', en: 'Go to the shop' },
    updateShop: { nb: 'Oppdater butikk', nn: 'Oppdater butikk', en: 'Update shop' },
    noGroupAccounts: {
        nb: 'Du har ingen gruppekontoer å knytte butikken til.',
        nn: 'Du har ingen gruppekontoar å knyte butikken til.',
        en: 'You have no group accounts to connect the shop to.',
    },
    connectToAccount: { nb: 'Knytt til konto', nn: 'Knyt til konto', en: 'Connect to account' },

    newProduct: { nb: 'Nytt produkt', nn: 'Nytt produkt', en: 'New product' },
    imageComesLater: {
        nb: 'Bilde legges til på produktkortet når produktet er laget.',
        nn: 'Bilete blir lagt til på produktkortet når produktet er laga.',
        en: 'An image is added on the product card once the product is created.',
    },
    createProduct: { nb: 'Lag nytt produkt', nn: 'Lag nytt produkt', en: 'Create a new product' },
    existingProduct: { nb: 'Eksisterende produkt', nn: 'Eksisterande produkt', en: 'Existing product' },
    optionalPrice: {
        nb: 'Pris (tom for produktets foreslåtte pris)',
        nn: 'Pris (tom for den føreslåtte prisen til produktet)',
        en: 'Price (empty for the product\'s suggested price)',
    },
    addProduct: { nb: 'Legg til produkt', nn: 'Legg til produkt', en: 'Add product' },
    inTheShop: (productName: string) => ({
        nb: `${productName} i butikken`,
        nn: `${productName} i butikken`,
        en: `${productName} in the shop`,
    }),
    update: { nb: 'Oppdater', nn: 'Oppdater', en: 'Update' },
    theProduct: { nb: 'Produktet', nn: 'Produktet', en: 'The product' },
    suggestedPriceElsewhere: {
        nb: 'Foreslått pris for andre butikker',
        nn: 'Føreslått pris for andre butikkar',
        en: 'Suggested price for other shops',
    },
    updateProduct: { nb: 'Oppdater produkt', nn: 'Oppdater produkt', en: 'Update product' },
    changedFromCatalogue: {
        nb: 'Produktet selges også i andre butikker, så navn, beskrivelse og strekkode endres fra produktkatalogen.',
        nn: 'Produktet blir òg selt i andre butikkar, så namn, beskriving og strekkode blir endra frå produktkatalogen.',
        en: 'The product is also sold in other shops, so its name, description and barcode are changed from the product '
            + 'catalogue.',
    },
    goToProduct: (productName: string) => ({
        nb: `Gå til produktsiden for ${productName}`,
        nn: `Gå til produktsida for ${productName}`,
        en: `Go to the product page for ${productName}`,
    }),
    isActive: { nb: 'AKTIV', nn: 'AKTIV', en: 'ACTIVE' },
    isInactive: { nb: 'INAKTIV', nn: 'INAKTIV', en: 'INACTIVE' },

    notForSale: { nb: 'Ikke i salg', nn: 'Ikkje i sal', en: 'Not for sale' },
    add: { nb: 'Legg til', nn: 'Legg til', en: 'Add' },
    addOne: (productName: string) => ({
        nb: `Legg til én ${productName}`,
        nn: `Legg til éin ${productName}`,
        en: `Add one ${productName}`,
    }),
    removeOne: (productName: string) => ({
        nb: `Fjern én ${productName}`,
        nn: `Fjern éin ${productName}`,
        en: `Remove one ${productName}`,
    }),

    noItems: {
        nb: 'Butikken har ingen varer ennå.',
        nn: 'Butikken har ingen varer enno.',
        en: 'The shop has no items yet.',
    },
    cart: { nb: 'Handlekurv', nn: 'Handlekorg', en: 'Cart' },
    itemsInCart: (count: number) => ({
        nb: `${count} ${count === 1 ? 'vare' : 'varer'}`,
        nn: `${count} ${count === 1 ? 'vare' : 'varer'}`,
        en: `${count} ${count === 1 ? 'item' : 'items'}`,
    }),
    emptyCart: { nb: 'Legg til varer for å handle.', nn: 'Legg til varer for å handle.', en: 'Add items to buy them.' },
    total: { nb: 'Totalt', nn: 'Totalt', en: 'Total' },
    buy: { nb: 'Kjøp', nn: 'Kjøp', en: 'Buy' },
    buying: { nb: 'Kjøper...', nn: 'Kjøper...', en: 'Buying...' },
    signInToBuy: { nb: 'Logg inn for å handle.', nn: 'Logg inn for å handle.', en: 'Sign in to buy.' },
    mayNotBuy: {
        nb: 'Du har ikke tilgang til å handle her.',
        nn: 'Du har ikkje tilgang til å handle her.',
        en: 'You do not have access to buy here.',
    },
    noAnswer: {
        nb: 'Vi fikk ikke svar. Trykk «Kjøp» igjen uten å endre handlekurven eller laste siden på nytt, så trekkes '
            + 'du bare én gang. Har du lastet siden på nytt, sjekk saldoen din først.',
        nn: 'Vi fekk ikkje svar. Trykk «Kjøp» igjen utan å endre handlekorga eller laste sida på nytt, så blir du '
            + 'berre trekt éin gong. Har du lasta sida på nytt, sjekk saldoen din først.',
        en: 'We got no answer. Press "Buy" again without changing the cart or reloading the page, and you are only '
            + 'charged once. If you have reloaded the page, check your balance first.',
    },
    thanks: { nb: 'Takk for kjøpet!', nn: 'Takk for kjøpet!', en: 'Thank you for your purchase!' },
    remainingBalance: { nb: 'Gjenstående saldo', nn: 'Attståande saldo', en: 'Remaining balance' },
    buyMore: { nb: 'Handle mer', nn: 'Handle meir', en: 'Buy more' },
} satisfies Texts

import type { Texts } from '@/lib/languages'

export const texts = {
    changeAddress: { nb: 'Endre adresse', nn: 'Endre adresse', en: 'Change address' },
    update: { nb: 'Oppdater', nn: 'Oppdater', en: 'Update' },
    address: { nb: 'Adresse', nn: 'Adresse', en: 'Address' },
    domain: { nb: 'Domene', nn: 'Domene', en: 'Domain' },

    forwarding: { nb: 'Videresending', nn: 'Vidaresending', en: 'Forwarding' },
    save: { nb: 'Lagre', nn: 'Lagre', en: 'Save' },
    forwardToPrivateEmail: {
        nb: 'Videresend til privat e-post',
        nn: 'Vidaresend til privat e-post',
        en: 'Forward to private email',
    },
} satisfies Texts

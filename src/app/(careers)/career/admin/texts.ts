import type { Texts } from '@/lib/languages'

export const texts = {
    administration: { nb: 'Administrasjon', nn: 'Administrasjon', en: 'Administration' },
    chooseInMenu: {
        nb: 'Velg hva du vil administrere i menyen',
        nn: 'Vel kva du vil administrere i menyen',
        en: 'Choose in the menu what you want to manage',
    },
    adminNavigation: { nb: 'Adminnavigasjon', nn: 'Adminnavigasjon', en: 'Admin navigation' },

    companies: { nb: 'Bedrifter', nn: 'Bedrifter', en: 'Companies' },
    newCompany: { nb: 'Ny bedrift', nn: 'Ny bedrift', en: 'New company' },
    create: { nb: 'Lag', nn: 'Lag', en: 'Create' },
} satisfies Texts

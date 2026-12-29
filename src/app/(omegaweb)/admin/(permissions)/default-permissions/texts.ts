import type { Texts } from '@/lib/languages'

export const texts = {
    defaultPermissions: { nb: 'Standardtilganger', nn: 'Standardtilgangar', en: 'Default permissions' },
    cannotBeDefault: {
        nb: 'Denne tilgangen kan ikke være en standardtilgang',
        nn: 'Denne tilgangen kan ikkje vere ein standardtilgang',
        en: 'This permission cannot be a default permission',
    },
    save: { nb: 'Lagre', nn: 'Lagre', en: 'Save' },
} satisfies Texts

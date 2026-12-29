import type { Texts } from '@/lib/languages'

export const texts = {
    create: { nb: 'Opprett', nn: 'Opprett', en: 'Create' },
    unsavedChanges: {
        nb: 'Du har ulagrede endringer.',
        nn: 'Du har endringar som ikkje er lagra.',
        en: 'You have unsaved changes.',
    },
    allSaved: { nb: 'Alt er lagret.', nn: 'Alt er lagra.', en: 'Everything is saved.' },
    discard: { nb: 'Forkast', nn: 'Forkast', en: 'Discard' },
    inOrder: { nb: 'I orden', nn: 'I orden', en: 'Nothing missing' },
    noLicense: { nb: 'Ingen lisens', nn: 'Ingen lisens', en: 'No licence' },
    missing: { nb: 'Mangler:', nn: 'Manglar:', en: 'Missing:' },
    warning: { nb: 'Advarsel:', nn: 'Åtvaring:', en: 'Warning:' },
} satisfies Texts

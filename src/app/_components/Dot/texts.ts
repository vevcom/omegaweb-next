import type { Texts } from '@/lib/languages'

export const texts = {
    dotCount: { nb: 'Antall prikker', nn: 'Talet på prikkar', en: 'Number of dots' },
    reason: { nb: 'Grunn', nn: 'Grunn', en: 'Reason' },
    user: { nb: 'Bruker', nn: 'Brukar', en: 'User' },
    giveNewDot: { nb: 'Gi ny prikk', nn: 'Gi ny prikk', en: 'Give a new dot' },
    giveDot: { nb: 'Gi prikk', nn: 'Gi prikk', en: 'Give dot' },
    changeDot: { nb: 'Endre prikk', nn: 'Endre prikk', en: 'Change dot' },
    delete: { nb: 'Slett', nn: 'Slett', en: 'Delete' },

    noDots: { nb: 'Ingen prikker å vise', nn: 'Ingen prikkar å vise', en: 'No dots to show' },
    givenBy: { nb: 'Gitt av', nn: 'Gitt av', en: 'Given by' },
    given: { nb: 'Gitt', nn: 'Gitt', en: 'Given' },
    left: { nb: 'Igjen', nn: 'Igjen', en: 'Remaining' },
    expiryTimes: { nb: 'Utløpstider', nn: 'Utløpstider', en: 'Expiry dates' },
} satisfies Texts

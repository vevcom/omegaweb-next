import { careersAuthPages } from '@/app/(careers)/career/(auth)/config'
import type { EventPages } from '@/pageKits/events/config'

/** The company presentations as the career site's event pages: the events of that kind, in the career site's chrome. */
export const companyPresentationPages: EventPages = {
    mount: { site: 'CAREERS', mount: '/company-presentations' },
    config: {
        titles: { current: 'Bedriftspresentasjoner', archive: 'Tidligere bedriftspresentasjoner' },
        kindsToShow: ['COMPANY_PRESENTATION'],
        defaultKind: 'COMPANY_PRESENTATION',
        tagFilter: false,
        authPages: careersAuthPages,
    },
}

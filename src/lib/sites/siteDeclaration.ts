import type { SiteName } from './site'

/** What a site is, whatever domain it is served on. Where it is served is in sites.json. */
export type SiteDeclaration = {
    /** The name under the site's icon on a phone. */
    shortName: string,
    /** The colour the site stands on, as #rrggbb. */
    background: string,
    /**
     * A square picture that fills the icon to its edges, as a path from the root of the repo.
     * Null for a site no one has drawn one for, which then cannot be made an app.
     */
    icon: string | null,
}

export const siteDeclarations: Record<SiteName, SiteDeclaration> = {
    OMEGAWEB: {
        shortName: 'Sct. Omega',
        background: '#131318',
        icon: 'public/icon-512.png',
    },
    CAREERS: {
        shortName: 'Contactor',
        background: '#eef1f6',
        icon: null,
    },
    REVUE: {
        shortName: 'Omegarevyen',
        background: '#140d0c',
        icon: null,
    },
}

import type { SiteApp } from './domainConfig'

/**
 * What a domain says of the app that may open its links: Apple's app site association and Google's
 * asset links. Each is null for an app whose signer on that platform the config does not name.
 */

/**
 * Apple's file. The app opens every page of the site but the terms, which someone registering in the browser
 * reads on the way. The api stays there too, since a sign in under way comes back to it, and so do the files of
 * the store.
 */
export function appleAppSiteAssociation({ id, appleTeamId }: SiteApp) {
    if (!appleTeamId) return null
    return {
        applinks: {
            details: [{
                appIDs: [`${appleTeamId}.${id}`],
                components: [
                    { '/': '/api/*', exclude: true },
                    { '/': '/store/*', exclude: true },
                    { '/': '/terms', exclude: true },
                    { '/': '*' },
                ],
            }],
        },
    }
}

/** Google's file, which names the app alone: which paths the app opens is in its own manifest. */
export function androidAssetLinks({ id, androidCertificates }: SiteApp) {
    if (!androidCertificates) return null
    return [{
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
            namespace: 'android_app',
            package_name: id,
            sha256_cert_fingerprints: androidCertificates,
        },
    }]
}

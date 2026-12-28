import { siteDeclarations } from '@/lib/sites/siteDeclaration'
import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
    const { shortName, background } = siteDeclarations.OMEGAWEB
    return {
        name: 'Sct. Omega Broderskab',
        short_name: shortName,
        description: 'Hjemmesiden for linjeforeningen Sanctus Omega Broderskab ved NTNU.',
        start_url: '/',
        display: 'standalone',
        background_color: background,
        theme_color: '#131316',
        icons: [
            {
                src: '/icon-192.png',
                sizes: '192x192',
                type: 'image/png',
                purpose: 'any',
            },
            {
                src: '/icon-512.png',
                sizes: '512x512',
                type: 'image/png',
                purpose: 'any',
            },
            {
                src: '/icon-192.png',
                sizes: '192x192',
                type: 'image/png',
                purpose: 'maskable',
            },
            {
                src: '/icon-512.png',
                sizes: '512x512',
                type: 'image/png',
                purpose: 'maskable',
            },
        ],
    }
}

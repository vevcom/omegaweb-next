import { serverPage } from '@/app/ServerPage'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'

// The not-found page has no metadata of its own; the title comes from here.
export const metadata: Metadata = {
    title: { absolute: 'Fant ikke siden | Omegarevyen' },
}

/** Catches the urls under /revue no route matches, so that the 404 page renders inside the revue layout. */
const { page } = serverPage({
    allowUnregistered: true,
    operation: () => notFound(),
    render: () => null,
})

export default page

import { careerNotFoundRoutes } from '@/app/(careers)/career/[...notFound]/routes'
import { serverPage } from '@/app/ServerPage'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'

// The not-found page has no metadata of its own; the title comes from here.
export const metadata: Metadata = {
    title: { absolute: 'Fant ikke siden | Contactor NTNU' },
}

/** Catches the urls under /career no route matches, so that the 404 page renders inside the career layout. */
const { page } = serverPage({
    route: careerNotFoundRoutes.notFound,
    allowUnregistered: true,
    operation: () => notFound(),
    render: () => null,
})

export default page

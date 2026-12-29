import { texts } from '@/app/texts'
import { serverPage } from '@/app/ServerPage'
import { notFound } from 'next/navigation'

/**
 * Catches every url no route matches, so that the 404 page renders inside Omega's layout: the
 * root layout has no navigation of its own, and a not-found page there would stand bare.
 */
const { page, generateMetadata } = serverPage({
    allowUnregistered: true,
    operation: () => null,
    // The not-found page has no metadata of its own; the title comes from here.
    metadata: () => ({ title: texts.pageNotFound }),
    render: () => notFound(),
})

export default page
export { generateMetadata }

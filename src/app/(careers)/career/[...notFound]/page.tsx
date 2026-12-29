import { texts } from '@/app/texts'
import { serverPage } from '@/app/ServerPage'
import { notFound } from 'next/navigation'

/** Catches the urls under /career no route matches, so that the 404 page renders inside the career layout. */
const { page, generateMetadata } = serverPage({
    allowUnregistered: true,
    operation: () => null,
    // The not-found page has no metadata of its own; the title comes from here. Absolute, as the
    // group's template does not reach a not-found page and Omega's would be applied instead.
    metadata: () => ({ title: { absolute: texts.pageNotFoundOn('Contactor NTNU') } }),
    render: () => notFound(),
})

export default page
export { generateMetadata }

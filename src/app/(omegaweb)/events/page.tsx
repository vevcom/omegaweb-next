import { omegaEventPages } from '@/app/(omegaweb)/events/config'
import { eventsPage } from '@/pageKits/events/pages/EventsPage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(eventsPage(omegaEventPages))

export default page
export { generateMetadata }

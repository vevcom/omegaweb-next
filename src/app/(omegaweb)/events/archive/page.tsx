import { omegaEventPages } from '@/app/(omegaweb)/events/config'
import { eventsArchivePage } from '@/pageKits/events/pages/EventsArchivePage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(eventsArchivePage(omegaEventPages))

export default page
export { generateMetadata }

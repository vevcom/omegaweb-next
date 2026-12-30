import { omegaEventPages } from '@/app/(omegaweb)/events/config'
import { eventPage } from '@/pageKits/events/pages/EventPage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(eventPage(omegaEventPages))

export default page
export { generateMetadata }

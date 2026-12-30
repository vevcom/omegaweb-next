import { companyPresentationPages } from '@/app/(careers)/career/company-presentations/config'
import { eventsArchivePage } from '@/pageKits/events/pages/EventsArchivePage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(eventsArchivePage(companyPresentationPages))

export default page
export { generateMetadata }

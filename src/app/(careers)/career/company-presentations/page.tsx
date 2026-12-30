import { companyPresentationPages } from '@/app/(careers)/career/company-presentations/config'
import { eventsPage } from '@/pageKits/events/pages/EventsPage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(eventsPage(companyPresentationPages))

export default page
export { generateMetadata }

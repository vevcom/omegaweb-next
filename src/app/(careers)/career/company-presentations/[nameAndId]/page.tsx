import { companyPresentationPages } from '@/app/(careers)/career/company-presentations/config'
import { eventPage } from '@/pageKits/events/pages/EventPage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(eventPage(companyPresentationPages))

export default page
export { generateMetadata }

import { companyPresentationPages } from '@/app/(careers)/career/company-presentations/config'
import { eventAttendancePage } from '@/pageKits/events/pages/EventAttendancePage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(eventAttendancePage(companyPresentationPages))

export default page
export { generateMetadata }

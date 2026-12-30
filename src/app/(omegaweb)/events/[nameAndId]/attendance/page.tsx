import { omegaEventPages } from '@/app/(omegaweb)/events/config'
import { eventAttendancePage } from '@/pageKits/events/pages/EventAttendancePage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(eventAttendancePage(omegaEventPages))

export default page
export { generateMetadata }

import { speedInterviewPages } from '@/app/(careers)/career/speed-interviews/config'
import { eventAttendancePage } from '@/pageKits/events/pages/EventAttendancePage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(eventAttendancePage(speedInterviewPages))

export default page
export { generateMetadata }

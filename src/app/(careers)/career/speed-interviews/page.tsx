import { speedInterviewPages } from '@/app/(careers)/career/speed-interviews/config'
import { eventsPage } from '@/pageKits/events/pages/EventsPage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(eventsPage(speedInterviewPages))

export default page
export { generateMetadata }

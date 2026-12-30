import { speedInterviewPages } from '@/app/(careers)/career/speed-interviews/config'
import { eventsArchivePage } from '@/pageKits/events/pages/EventsArchivePage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(eventsArchivePage(speedInterviewPages))

export default page
export { generateMetadata }

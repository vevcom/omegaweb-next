import { speedInterviewPages } from '@/app/(careers)/career/speed-interviews/config'
import { eventPage } from '@/pageKits/events/pages/EventPage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(eventPage(speedInterviewPages))

export default page
export { generateMetadata }

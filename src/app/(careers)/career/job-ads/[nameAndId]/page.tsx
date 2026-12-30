import { careerJobAdPages } from '@/app/(careers)/career/job-ads/config'
import { jobAdPage } from '@/pageKits/jobAds/pages/JobAdPage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(jobAdPage(careerJobAdPages))

export default page
export { generateMetadata }

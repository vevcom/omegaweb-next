import { careerJobAdPages } from '@/app/(careers)/career/job-ads/config'
import { jobAdsPage } from '@/pageKits/jobAds/pages/JobAdsPage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(jobAdsPage(careerJobAdPages))

export default page
export { generateMetadata }

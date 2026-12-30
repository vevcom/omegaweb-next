import { careerJobAdPages } from '@/app/(careers)/career/job-ads/config'
import { jobAdsArchivePage } from '@/pageKits/jobAds/pages/JobAdsArchivePage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(jobAdsArchivePage(careerJobAdPages))

export default page
export { generateMetadata }

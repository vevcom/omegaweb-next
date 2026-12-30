import { omegaJobAdPages } from '@/app/(omegaweb)/job-ads/config'
import { jobAdsPage } from '@/pageKits/jobAds/pages/JobAdsPage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(jobAdsPage(omegaJobAdPages))

export default page
export { generateMetadata }

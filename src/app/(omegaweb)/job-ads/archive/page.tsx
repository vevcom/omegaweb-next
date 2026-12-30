import { omegaJobAdPages } from '@/app/(omegaweb)/job-ads/config'
import { jobAdsArchivePage } from '@/pageKits/jobAds/pages/JobAdsArchivePage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(jobAdsArchivePage(omegaJobAdPages))

export default page
export { generateMetadata }

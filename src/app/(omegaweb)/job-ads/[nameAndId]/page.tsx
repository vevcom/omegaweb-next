import { omegaJobAdPages } from '@/app/(omegaweb)/job-ads/config'
import { jobAdPage } from '@/pageKits/jobAds/pages/JobAdPage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(jobAdPage(omegaJobAdPages))

export default page
export { generateMetadata }

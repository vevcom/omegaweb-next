import { omegaMailServerPages } from './config'
import { mailServerRoutes } from '@/pageKits/mailServer/routes'

export const omegaMailServerRoutes = mailServerRoutes(omegaMailServerPages)

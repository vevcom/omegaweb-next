import { omegaMailServerPages } from './config'
import { mailServerPageKit } from '@/pageKits/mailServer/kit'

export const omegaMailServerRoutes = mailServerPageKit.routes(omegaMailServerPages)

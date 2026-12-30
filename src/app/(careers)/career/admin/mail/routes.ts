import { careerMailServerPages } from './config'
import { mailServerPageKit } from '@/pageKits/mailServer/kit'

export const careerMailServerRoutes = mailServerPageKit.routes(careerMailServerPages)

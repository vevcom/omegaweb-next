import { careerMailServerPages } from './config'
import { mailServerRoutes } from '@/pageKits/mailServer/routes'

export const careerMailServerRoutes = mailServerRoutes(careerMailServerPages)

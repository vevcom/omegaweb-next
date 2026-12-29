import { revueMailServerPages } from './config'
import { mailServerRoutes } from '@/pageKits/mailServer/routes'

export const revueMailServerRoutes = mailServerRoutes(revueMailServerPages)

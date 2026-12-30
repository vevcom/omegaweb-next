import { revueMailServerPages } from './config'
import { mailServerPageKit } from '@/pageKits/mailServer/kit'

export const revueMailServerRoutes = mailServerPageKit.routes(revueMailServerPages)

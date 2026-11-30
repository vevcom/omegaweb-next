import '@ow-server-only'
import { reportContract } from './contract'
import { implementSpecialArticle } from '@/cms/articles/implement'

export const reportOperations = implementSpecialArticle(reportContract, { special: 'REPORT_PAGE' })

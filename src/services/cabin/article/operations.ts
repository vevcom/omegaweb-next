import '@ow-server-only'
import { cabinArticleContract } from './contract'
import { implementSpecialArticle } from '@/cms/articles/implement'

export const cabinArticleOperations = implementSpecialArticle(cabinArticleContract, { special: 'CABIN_PAGE' })

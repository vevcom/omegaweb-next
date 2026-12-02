import '@ow-server-only'
import { newStudentContract } from './contract'
import { implementSpecialArticle } from '@/cms/articles/implement'

export const newStudentOperations = implementSpecialArticle(newStudentContract, { special: 'NEW_STUDENT_PAGE' })

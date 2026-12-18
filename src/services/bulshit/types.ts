import type { bulshitFieldsToExpose } from './constants'
import type { Bulshit } from '@/prisma-generated-pn-types'

export type BulshitFiltered = Pick<Bulshit, typeof bulshitFieldsToExpose[number]>

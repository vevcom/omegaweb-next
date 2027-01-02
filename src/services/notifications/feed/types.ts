import type { feedItemSelection } from './constants'
import type { Prisma } from '@/prisma-generated-pn-types'

export type FeedItemFiltered = Prisma.FeedItemGetPayload<{ select: typeof feedItemSelection }>

export type UnseenInFeed = { newest: FeedItemFiltered[], count: number }

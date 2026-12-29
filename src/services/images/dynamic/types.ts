import type { VisibleTo } from '@/auth/visibility/visibleTo'
import type { DoubleLevel } from '@/services/visibility/types'

/** What the authorizer of the list hands it: whose memberships must pass which level of a collection. */
export type ImageCollectionFilter = VisibleTo & { level: DoubleLevel }

import type { VisibilityMatrix } from '@/services/visibility/types'

/**
 * The owners of an alias or a list at an end of a relation that the page does not know, one not yet picked
 * or one in the flow, given to the authorizer as owners the viewer passes.
 * The server decides with the owners it reads.
 */
export const ownersNotKnownHere: VisibilityMatrix = { requirements: [] }

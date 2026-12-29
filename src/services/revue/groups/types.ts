import type { revueGroupOperations } from './operations'

export type RevueGroupsForNewRevue = Awaited<ReturnType<typeof revueGroupOperations.readManyForNewRevue>>

export type GroupAndOrder = { id: number, order: number, pensioned: boolean }

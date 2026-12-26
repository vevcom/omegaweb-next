import type { chatSpaceOperations } from './subservice/operations'

type ChatSpaceOperations = typeof chatSpaceOperations
type ReadBy<Name extends 'readMembers' | 'readRooms'> =
    Awaited<ReturnType<ChatSpaceOperations[Name]['internalCall']>>[number]

export type ChatSpaceMemberOverview = ReadBy<'readMembers'>
export type ChatSpaceRoomOverview = ReadBy<'readRooms'>

'use client'
import { generatePaging } from './PagingGenerator'
import type { PagingReader } from './PagingGenerator'
import type { UserCursor, UserDetails, UserPagingReturn } from '@/services/users/types'

/**
 * Reads the pages of a user list: one of the user service's own page reads, or the users another
 * service lets be picked, such as those a chat space may take as members.
 */
export type UserPageReader = PagingReader<UserPagingReturn, UserCursor, UserDetails>

export const [UserPagingContext, UserPagingProvider] = generatePaging<UserPagingReturn, UserCursor, UserDetails>({
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})

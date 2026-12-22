'use client'
import { Paging } from './Paging'
import type { PagingReader } from './DeclaredPaging'
import type { UserCursor, UserDetails, UserPagingReturn } from '@/services/users/types'

/**
 * Reads the pages of a user list: one of the user service's own page reads, or the users another
 * service lets be picked, such as those a chat space may take as members.
 */
export type UserPageReader = PagingReader<UserPagingReturn, UserCursor, UserDetails>

export const UserPaging = Paging.fromReader<UserPagingReturn, UserCursor, UserDetails>({
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})

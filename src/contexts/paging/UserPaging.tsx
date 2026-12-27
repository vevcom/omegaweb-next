'use client'
import { PagingContext } from './PagingContext'
import type { PagingReader } from './MakePaging'
import type { UserCursor, UserDetails, UserPagingReturn } from '@/services/users/types'

/**
 * Reads the pages of a user list: one of the user service's own page reads, or the users another
 * service lets be picked, such as those a chat space may take as members.
 */
export type UserPageReader = PagingReader<UserPagingReturn, UserCursor, UserDetails>

export const UserPaging = PagingContext.fromReader<UserPagingReturn, UserCursor, UserDetails>({
    getCursor: ({ lastElement: { lastname, firstname, username } }) => ({ lastname, firstname, username }),
})

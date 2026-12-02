'use client'
import UserList from '@/components/User/UserList/UserList'
import { QueryParams } from '@/lib/queryParams/queryParams'
import useSiteRouter from '@/hooks/useSiteRouter'
import { appHref } from '@/lib/sites/href'

/**
 * The user list of the dot admin page. A click on a user's row puts that user in the query params,
 * which is where the page reads which user to show the dots of.
 */
export default function SelectUserForDots() {
    const { push } = useSiteRouter()

    return <UserList
        onRowClick={user => push(appHref(`/admin/dots?${QueryParams.userId.encodeUrl(user.id)}`))}
    />
}

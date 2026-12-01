'use client'
import { buttonClassName } from '@/components/UI/buttonClassName'
import PopUp from '@/components/PopUp/PopUp'
import UserList from '@/components/User/UserList/UserList'
import UsersSelectionProvider from '@/contexts/UsersSelection'
import { UserPagingProvider } from '@/contexts/paging/UserPaging'
import { useMemo } from 'react'
import type { ReactNode } from 'react'
import type { PopUpKeyType } from '@/contexts/PopUp'
import type { UserDetails, UserPageReader } from '@/services/users/types'

type PropTypes = {
    popUpKey: PopUpKeyType,
    buttonText: string,
    whoCanBeAdded?: string,
    /** Reads the users to pick among. Left out, they are the user list's own: the active students. */
    readPage?: UserPageReader,
    /** The form that adds the users picked, which reads them from `UsersSelectionContext`. */
    children: ReactNode,
}

/** A pop-up with the user list to pick users in, and the form that adds those picked. */
export default function AddUsersPopUp({ popUpKey, buttonText, whoCanBeAdded, readPage, children }: PropTypes) {
    // The same object across renders, since the list starts over when its details are replaced.
    const listDetails = useMemo((): UserDetails => ({ groups: [], partOfName: '', readPage }), [readPage])

    return (
        <PopUp
            popUpKey={popUpKey}
            showButtonClass={buttonClassName({ color: 'neutral', size: 's', className: 'self-start' })}
            showButtonContent={<>{buttonText}</>}
        >
            <UserPagingProvider
                serverRenderedData={[]}
                startPage={{ page: 0, pageSize: 50 }}
                details={listDetails}
            >
                <UsersSelectionProvider>
                    <div className="flex flex-col gap-2 min-w-[min(80vw,700px)]">
                        {whoCanBeAdded && <p className="text-base-content/80 text-s">{whoCanBeAdded}</p>}
                        {children}
                        <UserList />
                    </div>
                </UsersSelectionProvider>
            </UserPagingProvider>
        </PopUp>
    )
}

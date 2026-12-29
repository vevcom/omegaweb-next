'use client'
import UserList from './UserList'
import { texts } from './texts'
import { usePickText } from '#pickText'
import { useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faXmark } from '@fortawesome/free-solid-svg-icons'
import type { UserBasic, UserPagingReturn } from '@/services/users/types'
import type { UserPageReader } from '@/contexts/paging/UserPaging'

export type UserName = Pick<UserBasic, 'id' | 'firstname' | 'lastname'>

export type UserPickerProps = {
    /** The users among those selected whose names are known before the list has shown them. */
    known?: readonly UserName[],
    /** Reads the users to pick among. Left out, they are the user list's own: the active students. */
    readPage?: UserPageReader,
}

/**
 * The users selected, as chips with a cross that removes each, above a user list in which a row and
 * its check button toggle its user. It holds no selection: `selected` is what is selected, and
 * `onToggle` and `onRemove` say what was done. It learns the name of a user toggled in the list,
 * since the list may not hold that user once it is searched or scrolled.
 */
export default function UserPicker({ label, selected, known, readPage, onToggle, onRemove }: UserPickerProps & {
    label: string,
    selected: readonly number[],
    onToggle: (user: UserPagingReturn) => void,
    onRemove: (userId: number) => void,
}) {
    const pickText = usePickText()
    const [learned, setLearned] = useState<ReadonlyMap<number, UserName>>(new Map())
    const toggle = (user: UserPagingReturn) => {
        setLearned(previous => new Map(previous).set(user.id, user))
        onToggle(user)
    }
    const nameOf = (userId: number) => {
        const user = learned.get(userId) ?? known?.find(knownUser => knownUser.id === userId)
        return user ? `${user.firstname} ${user.lastname}` : pickText(texts.unnamedUser(userId))
    }

    return <fieldset className="min-w-0 m-0 p-0 border-none flex flex-col gap-2">
        <legend className="mb-2 text-base-content/80">{label}</legend>
        {selected.length === 0
            ? <p className="m-0 text-s text-base-content/80 italic">{pickText(texts.noneSelected)}</p>
            : <ul className="m-0 p-0 list-none flex flex-row flex-wrap gap-2">
                {selected.map(userId => <li key={userId}>
                    <span className="inline-flex items-center rounded-round border border-base-300 bg-base-200 text-s">
                        <span className="py-1 pl-3 pr-1">{nameOf(userId)}</span>
                        <button
                            type="button"
                            aria-label={pickText(texts.remove(nameOf(userId)))}
                            onClick={() => onRemove(userId)}
                            className="
                                flex items-center justify-center size-6 mr-1 border-none rounded-full bg-transparent
                                text-base-content/80 cursor-pointer
                                hover:text-error
                            "
                        >
                            <FontAwesomeIcon icon={faXmark} />
                        </button>
                    </span>
                </li>)}
            </ul>}
        <UserList readPage={readPage} selected={selected} onToggleClick={toggle} onRowClick={toggle} />
    </fieldset>
}

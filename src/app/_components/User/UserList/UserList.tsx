'use client'
import Dropdown from '@/components/UI/Dropdown'
import TextInput from '@/components/UI/TextInput'
import Checkbox from '@/components/UI/Checkbox'
import useAction from '@/hooks/capabilities/useAction'
import { userClientCapabilities } from '@/capabilities/users/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { UserPaging } from '@/contexts/paging/UserPaging'
import { Paging } from '@/components/Paging/Paging'
import UserNameCell from '@/components/User/UserList/UserNameCell'
import { classLabelOf } from '@/components/User/UserList/classLabelOf'
import { useGroups } from '@/contexts/Groups'
import { groupLib } from '@/services/groups/lib'
import { relationshipStatusConfig } from '@/services/users/constants'
import { QueryParams } from '@/lib/queryParams/queryParams'
import { UserListFiltersContext } from '@/contexts/UserListFilters'
import { FiltersToggleButton } from '@/components/User/UserList/UserListFiltersToggle'
import useSiteRouter from '@/hooks/useSiteRouter'
import { userRoutes } from '@/app/(omegaweb)/users/routes'
import { RelationshipStatus } from '@/prisma-generated-pn-types'
import { useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCheck, faSort, faSortDown, faSortUp } from '@fortawesome/free-solid-svg-icons'
import type { UserCursor, UserDetails, UserPagingReturn, UserPartition } from '@/services/users/types'
import type { ActionState } from '@/hooks/capabilities/useAction'
import type { ReadPageInput } from '@/lib/paging/types'
import type { UserPageReader } from '@/contexts/paging/UserPaging'
import type { ChangeEvent, KeyboardEvent, MouseEvent, ReactNode } from 'react'
import type { GroupType } from '@/prisma-generated-pn-types'
import type { ExpandedGroup, ExpandedGroupsOfAllTypes } from '@/services/groups/types'
import type { AppHref } from '@/lib/sites/href'

type GroupSelectionType = Exclude<GroupType, 'INTEREST_GROUP' | 'MANUAL_GROUP' | 'REVUE_SUB_GROUP'>

type SortField = 'name' | 'username'

type Column = {
    key: string,
    head?: string,
    cell: (user: UserPagingReturn) => ReactNode,
    /** Makes the head a button that sorts by this. */
    sortedBy?: SortField,
    /** A phone has room for the name and what stands to the left of it. */
    hiddenOnPhone?: boolean,
}

type PropTypes = {
    /** What stands to the left of each user's name. */
    displayForUser?: (user: UserPagingReturn) => ReactNode
    /**
     * What a click on a row does. Left out, the row leads to `userHref`, and its name is a link there.
     * `null`, the row does nothing.
     */
    onRowClick?: ((user: UserPagingReturn) => void) | null,
    /** Where a row leads when it is given no `onRowClick`. Defaults to the user's profile. */
    userHref?: (user: UserPagingReturn) => AppHref,
    /**
     * Takes the name to filter on from the `search` query param instead of its own input, for a
     * page whose PageWrapper header has the search.
     */
    nameFromSearchParam?: boolean,
    /** Which of the user service's own lists it reads. Left out, the active omega students. */
    partition?: UserPartition,
    /** Reads the pages from elsewhere, such as those a chat space may take as members. With it, `partition` says nothing. */
    readPage?: UserPageReader,
    /**
     * Gives each row a check button of its own, which hands its user to `onToggleClick` and not to the
     * row, pressed for those in `selected`. What a press means is the caller's.
     */
    onToggleClick?: (user: UserPagingReturn) => void,
    selected?: readonly number[],
    /** The groups to filter by, from a server parent one step up. Left out, they are the GroupsProvider's. */
    groups?: ExpandedGroupsOfAllTypes,
    /**
     * Shows the relationship status of each user, and a filter on it. The reads of the active students and of
     * everyone not archived take the filter, and no other does.
     */
    showsRelationshipStatus?: boolean,
}

const groupFilters: { type: GroupSelectionType, label: string, searchable?: boolean }[] = [
    { type: 'COMMITTEE', label: 'Komité', searchable: true },
    { type: 'CLASS', label: 'Klasse' },
    { type: 'STUDY_PROGRAMME', label: 'Studieprogram' },
    { type: 'OMEGA_MEMBERSHIP_GROUP', label: 'Medlemskap' },
]

const relationshipStatusOptions: { value: RelationshipStatus | 'NULL', label: string }[] = [
    ...Object.values(RelationshipStatus)
        .filter(status => status !== RelationshipStatus.NOT_SPECIFIED)
        .map(status => ({ value: status, label: relationshipStatusConfig[status].label })),
    { value: 'NULL', label: 'Alle' },
]

const NO_USERS: UserPagingReturn[] = []
const START_PAGE = { page: 0, pageSize: 50 } as const

function getGroupType(groups: ExpandedGroupsOfAllTypes, type: GroupType) {
    return groups[type] ?? []
}

function getGroupOptions(
    groups: ExpandedGroupsOfAllTypes,
    type: GroupType
): { value: number | 'NULL', label: string, key: string }[] {
    return [
        ...getGroupType(groups, type).map(group => ({
            value: group.id,
            label: group.name,
            key: group.id.toString()
        })),
        {
            value: 'NULL',
            label: 'Alle',
            key: 'NULL'
        },
    ]
}

function getOrdereOptions(group: ExpandedGroup): { value: number | 'NULL', label: string, key: string }[] {
    return [
        ...groupLib.orderOptions(group),
        {
            value: 'NULL',
            label: 'Alle aktive',
            key: 'NULL'
        },
    ]
}

const sortableClassName = `
    p-0! select-none whitespace-nowrap
    hover:underline
`
const sortButtonClassName = `
    w-full h-auto block py-3 px-4 [font:inherit] text-inherit [text-align:inherit] border-none bg-transparent
    rounded-round cursor-pointer
`

/** On the rows of users and not on the table, whose last row holds the button of the paging. */
const rowButtonsClassName = `
    [&_td_button]:border-none [&_td_button]:bg-transparent [&_td_button]:size-[25px] [&_td_button]:grid
    [&_td_button]:place-items-center [&_td_button]:rounded-round [&_td_button]:cursor-pointer
`

/**
 * A list of users, read a page at a time by a paging of its own, so two lists on a page page and
 * search apart. It starts from the name in the `search` query param when it takes the name from there.
 */
export default function UserList(props: PropTypes) {
    const { readPage, nameFromSearchParam } = props
    const searchParamName = useSearchParams().get(QueryParams.search.name) ?? ''
    const [startName] = useState(nameFromSearchParam ? searchParamName : '')
    // The same object across renders, since the list starts over when its details are replaced.
    const details = useMemo((): UserDetails => ({ groups: [], partOfName: startName }), [startName])
    const [partition, setPartition] = useState<UserPartition>(props.partition ?? 'activeOmegaStudents')
    const ownReaders = {
        activeOmegaStudents: useOwnReader(useAction(ClientCapabilities.under(userClientCapabilities, 'readPage'))),
        unarchived: useOwnReader(useAction(ClientCapabilities.under(userClientCapabilities, 'readUnarchivedPage'))),
        archived: useOwnReader(useAction(ClientCapabilities.under(userClientCapabilities, 'readArchivedPage'))),
    }

    return <Paging.Provider
        paging={UserPaging}
        serverRenderedData={NO_USERS}
        startPage={START_PAGE}
        details={details}
        reader={readPage ?? ownReaders[partition].reader}
    >
        <PagedUserList
            {...props}
            partition={partition}
            // The list covers the active omega students. An admin may widen it to everyone who is not archived.
            // A list read from elsewhere covers whom its reader says, and is not widened.
            canWiden={ownReaders.unarchived.authorized && !readPage && partition !== 'archived'}
            onWiden={widened => setPartition(widened ? 'unarchived' : 'activeOmegaStudents')}
        />
    </Paging.Provider>
}

/** The users of UserPaging, with filters for groups and a search bar. */
function PagedUserList({
    displayForUser,
    onRowClick,
    userHref = user => userRoutes.user(user).href,
    nameFromSearchParam = false,
    onToggleClick,
    selected = [],
    groups: handedDownGroups,
    showsRelationshipStatus = false,
    partition,
    canWiden,
    onWiden,
}: PropTypes & {
    partition: UserPartition,
    canWiden: boolean,
    onWiden: (widened: boolean) => void,
}) {
    const { details, setDetails } = Paging.useDetails(UserPaging)
    const router = useSiteRouter()
    const clickRow = onRowClick === undefined ? (user: UserPagingReturn) => router.push(userHref(user)) : onRowClick
    // A row that leads to the user is reached by the link of its name, and one that does what its check button does by
    // the button, so only a row that does something else is reached from the keyboard itself.
    const rowTakesFocus = onRowClick && onRowClick !== onToggleClick
    const searchParamName = useSearchParams().get(QueryParams.search.name) ?? ''
    const filtersContext = useContext(UserListFiltersContext)
    const [localFiltersOpen, setLocalFiltersOpen] = useState(false)
    const filtersOpen = filtersContext?.open ?? localFiltersOpen

    const groupSelected = !!details.selectedGroup

    const groups = useGroups(handedDownGroups)
    const [groupSelection, setGroupSelection] = useState<Record<GroupSelectionType, {
            group: ExpandedGroup | null,
            groupOrder: number | 'ACTIVE'
        }>>({
            COMMITTEE: {
                group: null,
                groupOrder: 'ACTIVE'
            },
            CLASS: {
                group: null,
                groupOrder: 'ACTIVE'
            },
            STUDY_PROGRAMME: {
                group: null,
                groupOrder: 'ACTIVE'
            },
            OMEGA_MEMBERSHIP_GROUP: {
                group: null,
                groupOrder: 'ACTIVE'
            }
        })

    useEffect(() => {
        setDetails({
            ...details,
            groups: Object.values(groupSelection).reduce((acc, { group, groupOrder }) => {
                if (group) {
                    acc.push({
                        groupId: group.id,
                        groupOrder
                    })
                }
                return acc
            }, [] as { groupId: number, groupOrder: number | 'ACTIVE' }[])
        })
    }, [groupSelection])

    useEffect(() => {
        if (!nameFromSearchParam || details.partOfName === searchParamName) return
        setDetails({ ...details, partOfName: searchParamName })
    }, [searchParamName, nameFromSearchParam, details, setDetails])

    const activeFilterCount = Object.values(groupSelection).filter(({ group }) => group).length +
        (partition === 'unarchived' ? 1 : 0) +
        (details.relationshipStatus ? 1 : 0)
    const setActiveFilterCount = filtersContext?.setActiveCount
    useEffect(() => {
        setActiveFilterCount?.(activeFilterCount)
    }, [setActiveFilterCount, activeFilterCount])

    const currentSort = details.sort

    const handleChangeName = (e: ChangeEvent<HTMLInputElement>) => {
        setDetails({ ...details, partOfName: e.target.value })
    }

    const handleSort = (field: SortField) => {
        const direction = currentSort?.field === field && currentSort.direction === 'asc' ? 'desc' : 'asc'
        setDetails({ ...details, sort: { field, direction } })
    }

    const sortIcon = (field: SortField) => {
        if (currentSort?.field !== field) {
            return <FontAwesomeIcon icon={faSort} className="ml-1 text-primary-content text-[0.85em]" />
        }
        return (
            <FontAwesomeIcon
                icon={currentSort.direction === 'asc' ? faSortUp : faSortDown}
                className="text-primary-content ml-1 text-[0.85em]"
            />
        )
    }

    const ariaSort = (field: SortField) => {
        if (currentSort?.field !== field) return undefined
        return currentSort.direction === 'asc' ? 'ascending' : 'descending'
    }

    const handleGroupSelect = (groupId: number | 'NULL', type: GroupSelectionType) => {
        const group = groupLib.flattenExpanded(groups).find(({ id }) => id === groupId)
        const { groupOrder } = groupSelection[type]
        const hasOrder = groupLib.orderOptions(group).some(({ value }) => value === groupOrder)
        setGroupSelection({
            ...groupSelection,
            [type]: { group: group ?? null, groupOrder: hasOrder ? groupOrder : 'ACTIVE' },
        })
    }

    const handleGroupOrderSelect = (order: number | 'NULL', type: GroupSelectionType) => {
        // Said here, since the compiler does not check what is written at a key that is one of several.
        const groupOrder: number | 'ACTIVE' = order === 'NULL' ? 'ACTIVE' : order
        setGroupSelection({
            ...groupSelection,
            [type]: {
                ...groupSelection[type],
                groupOrder,
            }
        })
    }

    const handleRelationshipStatusSelect = (status: RelationshipStatus | 'NULL') => {
        setDetails({ ...details, relationshipStatus: status === 'NULL' ? undefined : status })
    }

    const stopSelectionClickPropagation = (event: MouseEvent<HTMLButtonElement>) => {
        event.stopPropagation()
    }

    const columns: Column[] = [
        ...(onToggleClick ? [{
            key: 'toggle',
            cell: (user: UserPagingReturn) => (
                <button
                    type="button"
                    className={selected.includes(user.id) ? 'bg-primary!' : ''}
                    aria-label={`Velg ${user.firstname} ${user.lastname}`}
                    aria-pressed={selected.includes(user.id)}
                    onClick={(event) => {
                        stopSelectionClickPropagation(event)
                        onToggleClick(user)
                    }}>
                    <FontAwesomeIcon icon={faCheck} />
                </button>
            ),
        }] : []),
        ...(displayForUser ? [{ key: 'display', cell: displayForUser }] : []),
        {
            key: 'name',
            head: 'Navn',
            sortedBy: 'name',
            cell: user => <UserNameCell
                user={user}
                href={onRowClick === undefined ? userHref(user) : undefined}
                relationshipStatus={showsRelationshipStatus ? relationshipStatusLabelOf(user) : undefined}
            />,
        },
        { key: 'username', head: 'Brukernavn', sortedBy: 'username', hiddenOnPhone: true, cell: user => user.username },
        { key: 'studyProgramme', head: 'Studie', hiddenOnPhone: true, cell: user => user.studyProgramme },
        { key: 'class', head: 'Klasse', hiddenOnPhone: true, cell: classLabelOf },
        ...(showsRelationshipStatus ? [
            { key: 'relationshipStatus', head: 'Sivilstatus', hiddenOnPhone: true, cell: relationshipStatusLabelOf },
        ] : []),
        ...(groupSelected ? [
            {
                key: 'title',
                head: 'Tittel',
                hiddenOnPhone: true,
                cell: (user: UserPagingReturn) => user.selectedGroupInfo?.title,
            },
            {
                key: 'admin',
                head: 'Administrator',
                hiddenOnPhone: true,
                cell: (user: UserPagingReturn) => (user.selectedGroupInfo?.admin ? 'Ja' : 'Nei'),
            },
        ] : []),
    ]

    return (
        <div className="h-full flex flex-col">
            <div className="w-full flex flex-row flex-wrap items-end mb-2 gap-4" onKeyDown={keepFilterFromSubmitting}>
                {
                    !nameFromSearchParam && (
                        <TextInput
                            name="partOfName"
                            label="Navn"
                            onChange={handleChangeName}
                            className="mt-0!"
                        />
                    )
                }
                {!filtersContext && (
                    <FiltersToggleButton
                        open={filtersOpen}
                        onToggle={() => setLocalFiltersOpen(previous => !previous)}
                        activeCount={activeFilterCount}
                    />
                )}
                <div className={`
                    contents
                    ${filtersOpen ? '' : 'max-mobile:hidden'}
                `}>
                    {groupFilters.map(({ type, label, searchable }) => {
                        const { group, groupOrder } = groupSelection[type]
                        return <div key={type} className="flex flex-col gap-2 min-w-[150px]">
                            <Dropdown
                                searchable={searchable}
                                label={label}
                                onChange={groupId => handleGroupSelect(groupId, type)}
                                options={getGroupOptions(groups, type)}
                            />
                            {
                                group && <Dropdown
                                    label="Orden"
                                    value={orderValue(groupOrder)}
                                    onChange={order => handleGroupOrderSelect(order, type)}
                                    options={getOrdereOptions(group)}
                                />
                            }
                        </div>
                    })}
                    {showsRelationshipStatus && <div className="flex flex-col gap-2 min-w-[150px]">
                        <Dropdown
                            label="Sivilstatus"
                            onChange={handleRelationshipStatusSelect}
                            options={relationshipStatusOptions}
                        />
                    </div>}
                    {
                        canWiden && (
                            <Checkbox
                                name="widen"
                                label="Vis også uteksaminerte og ikke opptatte"
                                checked={partition === 'unarchived'}
                                onChange={event => onWiden(event.target.checked)}
                            />
                        )
                    }
                </div>
            </div>
            <div className="flex-auto overflow-y-auto">
                <table className="ohma-table m-0!">
                    <thead>
                        <tr className="sticky top-0 z-1">
                            {columns.map(({ key, head, sortedBy, hiddenOnPhone }) => (sortedBy ? (
                                <th
                                    key={key}
                                    className={`
                                        ${sortableClassName}
                                        ${hiddenOnPhone ? 'max-mobile:hidden' : ''}
                                    `}
                                    aria-sort={ariaSort(sortedBy)}
                                >
                                    <button
                                        type="button"
                                        className={sortButtonClassName}
                                        onClick={() => handleSort(sortedBy)}
                                    >
                                        {head} {sortIcon(sortedBy)}
                                    </button>
                                </th>
                            ) : (
                                <th key={key} className={hiddenOnPhone ? 'max-mobile:hidden' : undefined}>{head}</th>
                            )))}
                        </tr>
                    </thead>
                    <tbody>
                        <Paging.EndlessScroll paging={UserPaging} loadingInfoWrapper={loadingInfo => (
                            <tr><td colSpan={columns.length}>{loadingInfo}</td></tr>
                        )} renderer={user => (
                            <tr
                                key={user.id}
                                className={`
                                    ${rowButtonsClassName}
                                    ${clickRow ? `
                                        cursor-pointer
                                        focus-visible:outline-2 focus-visible:outline-primary
                                        focus-visible:-outline-offset-2
                                    ` : ''}
                                `}
                                onClick={() => clickRow?.(user)}
                                tabIndex={rowTakesFocus ? 0 : undefined}
                                onKeyDown={rowTakesFocus ? event => {
                                    if (event.target !== event.currentTarget || !['Enter', ' '].includes(event.key)) return
                                    event.preventDefault()
                                    onRowClick(user)
                                } : undefined}
                            >
                                {columns.map(({ key, cell, hiddenOnPhone }) => (
                                    <td key={key} className={hiddenOnPhone ? 'max-mobile:hidden' : undefined}>
                                        {cell(user)}
                                    </td>
                                ))}
                            </tr>
                        )} />
                    </tbody>
                </table>
            </div>
        </div>
    )
}

/** The reader of one of the user service's own page reads, and whether the user may read it. */
function useOwnReader({ authorized, sessionLoading, run }: ActionState<
    { paging: ReadPageInput<number, UserCursor, UserDetails> },
    never,
    UserPagingReturn[]
>) {
    const read = useCallback<UserPageReader['read']>(paging => run({ params: { paging } }), [run])
    return { authorized, reader: { sessionLoading, read } }
}

/** Nothing for a user who has not said, as on their profile. */
function relationshipStatusLabelOf({ relationshipStatus }: UserPagingReturn) {
    if (!relationshipStatus || relationshipStatus === RelationshipStatus.NOT_SPECIFIED) return undefined
    return relationshipStatusConfig[relationshipStatus].label
}

/** The order asked for as the option of it. */
function orderValue(order: number | 'ACTIVE') {
    return order === 'ACTIVE' ? 'NULL' : order
}

/** Enter in a filter narrows the list, and submits no form the list is in. */
function keepFilterFromSubmitting(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Enter' && event.target instanceof HTMLInputElement) event.preventDefault()
}

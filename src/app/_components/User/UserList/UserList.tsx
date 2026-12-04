'use client'
import Dropdown from '@/components/UI/Dropdown'
import TextInput from '@/components/UI/TextInput'
import Checkbox from '@/components/UI/Checkbox'
import useAction from '@/hooks/useAction'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { UserPagingContext, UserPagingProvider } from '@/contexts/paging/UserPaging'
import EndlessScroll from '@/components/PagingWrappers/EndlessScroll'
import UserRow from '@/components/User/UserList/UserRow'
import { useGroups } from '@/contexts/ClientData'
import { flattenExpandedGroups } from '@/services/groups/flattenExpandedGroups'
import { orderOptions } from '@/lib/groups/groupOptions'
import { QueryParams } from '@/lib/queryParams/queryParams'
import { UserListFiltersContext } from '@/contexts/UserListFilters'
import { FiltersToggleButton } from '@/components/User/UserList/UserListFiltersToggle'
import useSiteRouter from '@/hooks/useSiteRouter'
import { omegaLinks } from '@/app/(omegaweb)/links'
import { useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCheck, faSort, faSortDown, faSortUp } from '@fortawesome/free-solid-svg-icons'
import type { UserCursor, UserDetails, UserPagingReturn, UserPartition } from '@/services/users/types'
import type { PagingCapability } from '@/contexts/paging/PagingGenerator'
import type { AuthorizerDataInput } from '@/hooks/useCapability'
import type { Rule } from '@/services/serviceContract'
import type { UserPageReader } from '@/contexts/paging/UserPaging'
import type { ChangeEvent, KeyboardEvent, MouseEvent, ReactNode } from 'react'
import type { GroupType } from '@/prisma-generated-pn-types'
import type { ExpandedGroup, ExpandedGroupsOfAllTypes } from '@/services/groups/types'
import type { AppHref } from '@/lib/sites/href'

type GroupSelectionType = Exclude<GroupType, 'INTEREST_GROUP' | 'MANUAL_GROUP' | 'REVUE_SUB_GROUP'>

type DisableGroupFilters = Partial<Record<GroupSelectionType, boolean>>

type SortField = 'name' | 'username'

type PropTypes = {
    className?: string
    displayForUser?: (user: UserPagingReturn) => ReactNode
    disableFilters?: DisableGroupFilters & {
        name?: boolean,
    },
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
}

const NO_USERS: UserPagingReturn[] = []
const START_PAGE = { page: 0, pageSize: 50 } as const

function getGroupType(groups: ExpandedGroupsOfAllTypes | null, type: GroupType) {
    return groups?.[type] ?? []
}

function getGroupOptions(
    groups: ExpandedGroupsOfAllTypes | null,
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
        ...orderOptions(group),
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
        activeOmegaStudents: useOwnReader(userCapabilities.readPage, {}),
        unarchived: useOwnReader(userCapabilities.readUnarchivedPage, {}),
        archived: useOwnReader(userCapabilities.readArchivedPage, {}),
    }

    return <UserPagingProvider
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
    </UserPagingProvider>
}

/**
 * Display users in UserPagingContext with filters for groups and a search bar.
 * @param className - The class name of the component
 * @param displayForUser - A function that returns a ReactNode for each user. It is displayed
 * to the left of the user's name, username, study, and class.
 * @param disableFilters - An object that specifies which filters to disable. The keys are the
 * names of the filters and the values are booleans. If a key is not present, the filter is enabled.
 * @returns - A component that displays a list of users with filters for groups and a search bar.
 */
function PagedUserList({
    className,
    displayForUser,
    disableFilters = {
        name: false,
        COMMITTEE: false,
        CLASS: false,
        STUDY_PROGRAMME: false,
        OMEGA_MEMBERSHIP_GROUP: false
    },
    onRowClick,
    userHref = user => omegaLinks.user(user),
    nameFromSearchParam = false,
    onToggleClick,
    selected = [],
    partition,
    canWiden,
    onWiden,
}: PropTypes & {
    partition: UserPartition,
    canWiden: boolean,
    onWiden: (widened: boolean) => void,
}) {
    const userPaging = useContext(UserPagingContext)
    const router = useSiteRouter()
    const clickRow = onRowClick === undefined ? (user: UserPagingReturn) => router.push(userHref(user)) : onRowClick
    // A row that leads to the user is reached by the link of its name, and one that does what its check button does by
    // the button, so only a row that does something else is reached from the keyboard itself.
    const rowTakesFocus = onRowClick && onRowClick !== onToggleClick
    const searchParamName = useSearchParams().get(QueryParams.search.name) ?? ''
    const filtersContext = useContext(UserListFiltersContext)
    const [localFiltersOpen, setLocalFiltersOpen] = useState(false)
    const filtersOpen = filtersContext?.open ?? localFiltersOpen

    const groupSelected = !!userPaging?.details.selectedGroup

    const groupsResult = useGroups()
    const groups = groupsResult.status === 'success' ? groupsResult.groups : null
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
        userPaging?.setDetails({
            ...userPaging.details,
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
        if (!nameFromSearchParam || !userPaging || userPaging.details.partOfName === searchParamName) return
        userPaging.setDetails({ ...userPaging.details, partOfName: searchParamName })
    }, [searchParamName, nameFromSearchParam, userPaging])

    const activeFilterCount = Object.values(groupSelection).filter(({ group }) => group).length +
        (partition === 'unarchived' ? 1 : 0)
    const setActiveFilterCount = filtersContext?.setActiveCount
    useEffect(() => {
        setActiveFilterCount?.(activeFilterCount)
    }, [setActiveFilterCount, activeFilterCount])

    if (!userPaging) throw new Error('Fant ikke UserPagingContext')

    const currentSort = userPaging.details.sort

    // Navn, Brukernavn, Studie and Klasse are always there, the rest follow the same
    // conditions as the header cells below. Used to span the loading row across the table.
    const columnCount = 4 +
        (onToggleClick ? 1 : 0) +
        (displayForUser ? 1 : 0) +
        (groupSelected ? 2 : 0)

    const handleChangeName = (e: ChangeEvent<HTMLInputElement>) => {
        userPaging.setDetails({ ...userPaging.details, partOfName: e.target.value })
    }

    const handleSort = (field: SortField) => {
        const direction = currentSort?.field === field && currentSort.direction === 'asc' ? 'desc' : 'asc'
        userPaging.setDetails({ ...userPaging.details, sort: { field, direction } })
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
        if (!groups) return
        setGroupSelection({
            ...groupSelection,
            [type]: {
                ...groupSelection[type],
                group: flattenExpandedGroups(groups).find(group => group.id === groupId) ?? null,
            }
        })
    }

    const handleGroupOrderSelect = (order: number | 'NULL', type: GroupSelectionType) => {
        const groupOrder = order === 'NULL' ? null : order
        setGroupSelection({
            ...groupSelection,
            [type]: {
                ...groupSelection[type],
                groupOrder,
            }
        })
    }

    const stopSelectionClickPropagation = (event: MouseEvent<HTMLButtonElement>) => {
        event.stopPropagation()
    }

    return (
        <div className={`
            ${'h-full flex flex-col'}
            ${className}
        `}>
            <div className="w-full flex flex-row flex-wrap items-end mb-2 gap-4" onKeyDown={keepFilterFromSubmitting}>
                {
                    !disableFilters.name && !nameFromSearchParam && (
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
                    {
                        !disableFilters.COMMITTEE && (
                            <div className="flex flex-col gap-2 min-w-[150px]">
                                <Dropdown
                                    searchable
                                    name="komite"
                                    label="Komité"
                                    onChange={groupId => handleGroupSelect(groupId, 'COMMITTEE')}
                                    options={getGroupOptions(groups, 'COMMITTEE')}
                                />
                                {
                                    groupSelection.COMMITTEE.group && <Dropdown
                                        name="orden"
                                        label="Orden"
                                        onChange={order => handleGroupOrderSelect(order, 'COMMITTEE')}
                                        options={getOrdereOptions(groupSelection.COMMITTEE.group)}
                                    />
                                }
                            </div>
                        )
                    }
                    {
                        !disableFilters.CLASS && (
                            <div className="flex flex-col gap-2 min-w-[150px]">
                                <Dropdown
                                    name="klasse"
                                    label="Klasse"
                                    onChange={groupId => handleGroupSelect(groupId, 'CLASS')}
                                    options={getGroupOptions(groups, 'CLASS')}
                                />
                                {
                                    groupSelection.CLASS.group && <Dropdown
                                        name="orden"
                                        label="Orden"
                                        onChange={order => handleGroupOrderSelect(order, 'CLASS')}
                                        options={getOrdereOptions(groupSelection.CLASS.group)}
                                    />
                                }
                            </div>
                        )
                    }
                    {
                        !disableFilters.STUDY_PROGRAMME && (
                            <div className="flex flex-col gap-2 min-w-[150px]">
                                <Dropdown
                                    name="studie"
                                    label="Studieprogram"
                                    onChange={groupId => handleGroupSelect(groupId, 'STUDY_PROGRAMME')}
                                    options={getGroupOptions(groups, 'STUDY_PROGRAMME')}
                                />
                                {
                                    groupSelection.STUDY_PROGRAMME.group && <Dropdown
                                        name="orden"
                                        label="Orden"
                                        onChange={order => handleGroupOrderSelect(order, 'STUDY_PROGRAMME')}
                                        options={getOrdereOptions(groupSelection.STUDY_PROGRAMME.group)}
                                    />
                                }
                            </div>
                        )
                    }
                    {
                        !disableFilters.OMEGA_MEMBERSHIP_GROUP && (
                            <div className="flex flex-col gap-2 min-w-[150px]">
                                <Dropdown
                                    name="medlemskap"
                                    label="Medlemskap"
                                    onChange={groupId => handleGroupSelect(groupId, 'OMEGA_MEMBERSHIP_GROUP')}
                                    options={getGroupOptions(groups, 'OMEGA_MEMBERSHIP_GROUP')}
                                />
                                {
                                    groupSelection.OMEGA_MEMBERSHIP_GROUP.group && <Dropdown
                                        name="orden"
                                        label="Orden"
                                        onChange={order => handleGroupOrderSelect(order, 'OMEGA_MEMBERSHIP_GROUP')}
                                        options={getOrdereOptions(groupSelection.OMEGA_MEMBERSHIP_GROUP.group)}
                                    />
                                }
                            </div>
                        )
                    }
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
                <table className="
                    ohma-table m-0!
                    [&_td_button]:border-none [&_td_button]:bg-transparent [&_td_button]:size-[25px] [&_td_button]:grid
                    [&_td_button]:place-items-center [&_td_button]:rounded-round [&_td_button]:cursor-pointer
                ">
                    <thead>
                        <tr className="sticky top-0 z-1">
                            {onToggleClick && <th></th>}
                            {displayForUser && <th></th>}
                            <th className={sortableClassName} aria-sort={ariaSort('name')}>
                                <button type="button" className={sortButtonClassName} onClick={() => handleSort('name')}>
                                    Navn {sortIcon('name')}
                                </button>
                            </th>
                            <th
                                className={`
                                    ${sortableClassName}
                                    max-mobile:hidden
                                `}
                                aria-sort={ariaSort('username')}
                            >
                                <button type="button" className={sortButtonClassName} onClick={() => handleSort('username')}>
                                    Brukernavn {sortIcon('username')}
                                </button>
                            </th>
                            <th className="max-mobile:hidden">Studie</th>
                            <th className="max-mobile:hidden">Klasse</th>
                            {
                                groupSelected && (
                                    <>
                                        <th className="max-mobile:hidden">Tittel</th>
                                        <th className="max-mobile:hidden">Administrator</th>
                                    </>
                                )
                            }
                        </tr>
                    </thead>
                    <tbody>
                        <EndlessScroll pagingContext={UserPagingContext} loadingInfoWrapper={loadingInfo => (
                            <tr><td colSpan={columnCount}>{loadingInfo}</td></tr>
                        )} renderer={user => (
                            <tr
                                key={user.id}
                                className={clickRow ? `
                                    cursor-pointer
                                    focus-visible:outline-2 focus-visible:outline-primary focus-visible:-outline-offset-2
                                ` : ''}
                                onClick={() => clickRow?.(user)}
                                tabIndex={rowTakesFocus ? 0 : undefined}
                                onKeyDown={rowTakesFocus ? event => {
                                    if (event.target !== event.currentTarget || !['Enter', ' '].includes(event.key)) return
                                    event.preventDefault()
                                    onRowClick(user)
                                } : undefined}
                            >
                                { onToggleClick &&
                                    <td>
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
                                    </td>
                                }
                                {
                                    displayForUser && <td>{displayForUser(user)}</td>
                                }
                                <UserRow
                                    groupSelected={groupSelected}
                                    user={user}
                                    href={onRowClick === undefined ? userHref(user) : undefined}
                                />
                            </tr>
                        )} />
                    </tbody>
                </table>
            </div>
        </div>
    )
}

/** The reader of one of the user service's own page reads, and whether the user may read it. */
function useOwnReader<EntryRule extends Rule>(
    capability: PagingCapability<UserPagingReturn, UserCursor, UserDetails, EntryRule>,
    input: AuthorizerDataInput<EntryRule>,
) {
    const { authorized, sessionLoading, run } = useAction(capability, input)
    const read = useCallback<UserPageReader['read']>(paging => run({ params: { paging } }), [run])
    return { authorized, reader: { sessionLoading, read } }
}

/** Enter in a filter narrows the list, and submits no form the list is in. */
function keepFilterFromSubmitting(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Enter' && event.target instanceof HTMLInputElement) event.preventDefault()
}

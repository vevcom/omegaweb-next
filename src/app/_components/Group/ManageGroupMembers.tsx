'use client'
import { Form } from '@/components/Form/Declared/Form'
import { buttonClassName } from '@/components/UI/buttonClassName'
import PopUp from '@/components/PopUp/PopUp'
import NumberInput from '@/components/UI/NumberInput'
import Checkbox from '@/components/UI/Checkbox'
import { SelectNumber } from '@/components/UI/Select'
import { useMemo, useState } from 'react'
import type { GroupMemberSubmitters, GroupMembershipSubmitters } from './GroupMemberManagementSubmitters'
import type { ReorderGroupMembersSubmitter } from './ReorderGroupMembersSubmitter'
import type { CSSProperties } from 'react'
import type { Rule } from '@/services/serviceContract'
import type { AllowedCapabilitiesJsObject } from '@/auth/authorizer/capabilities'
import type { UserPageReader } from '@/contexts/paging/UserPaging'
import type { PopUpKeyType } from '@/contexts/PopUp'

/**
 * Where a member row stacks, by the least width its columns need in rem. The rows stack by the width of the
 * component, not the screen, since it is mounted in columns of many widths. The class names are whole for Tailwind.
 */
const stackings = [
    { belowRem: 32, row: '@max-[32rem]:grid-cols-1 @max-[32rem]:gap-2', header: '@max-[32rem]:hidden' },
    { belowRem: 57.5, row: '@max-[57.5rem]:grid-cols-1 @max-[57.5rem]:gap-2', header: '@max-[57.5rem]:hidden' },
    { belowRem: 60, row: '@max-[60rem]:grid-cols-1 @max-[60rem]:gap-2', header: '@max-[60rem]:hidden' },
]

/**
 * The management of a group's members, given a group type's submitters of `groupMemberManagementContract`, and
 * what its page decided of each entry but `addMembers`, which lays out its columns. Each of its forms shows to
 * those its rule lets in. Given `reorder`, the type's submitter of its members' order, the members are dragged
 * into the order they are listed in.
 */
export function ManageGroupMembers<
    EntryRule extends Rule,
    ImplementationParams,
    ReorderRule extends Rule,
    ReorderImplementationParams,
>({ submitters, reorder, allowed, ...props }: ManageGroupMembersProps & {
    submitters: Form.BoundSubmitters<GroupMemberSubmitters<EntryRule, ImplementationParams>>,
    reorder?: Form.BoundSubmitters<ReorderGroupMembersSubmitter<ReorderRule, ReorderImplementationParams>>,
    allowed: AllowedCapabilitiesJsObject<LaidOutKey>,
}) {
    const offers = {
        removeMembers: allowed.removeMembers.authorized,
        setMemberAdmin: allowed.setMemberAdmin.authorized,
        setMemberTitle: allowed.setMemberTitle.authorized,
        destroyMembership: allowed.destroyMembership.authorized,
    }
    return <GroupMembers {...props} submitters={submitters} titleSubmitters={submitters} reorder={reorder} offers={offers} />
}

/**
 * The management of a group's members for a group type whose members' titles and admins are not set by
 * hand, as a study programme's, whose memberships follow Feide: it adds, removes and deletes memberships.
 */
export function ManageGroupMemberships<EntryRule extends Rule, ImplementationParams>({ submitters, allowed, ...props }:
    & ManageGroupMembersProps
    & {
        submitters: Form.BoundSubmitters<GroupMembershipSubmitters<EntryRule, ImplementationParams>>,
        allowed: AllowedCapabilitiesJsObject<Exclude<MembershipKey, 'addMembers'>>,
    }) {
    const offers = {
        removeMembers: allowed.removeMembers.authorized,
        setMemberAdmin: false,
        setMemberTitle: false,
        destroyMembership: allowed.destroyMembership.authorized,
    }
    return <GroupMembers {...props} submitters={submitters} offers={offers} />
}

export type ManageGroupMembersMember = {
    userId: number,
    name: string,
    title: string,
    admin: boolean,
    active: boolean,
}

export type ManageGroupMembersOrder = {
    order: number,
    members: ManageGroupMembersMember[],
}

type ManageGroupMembersProps = {
    groupId: number,
    /**
     * The order the group itself stands in. It is what the UI opens on, and the only order whose
     * memberships are the group's current ones - the rest are history.
     */
    groupOrder: number,
    /**
     * The group's memberships grouped by the order they belong to. Every order the group has
     * memberships in should be here, including `groupOrder` even when it has none yet.
     */
    orders: ManageGroupMembersOrder[],
    /** The group's own order lists its active members, with a switch to show the inactive ones too. */
    hidesInactiveByDefault?: boolean,
    /** For a group type that follows Omega's order, where a membership added to an earlier order is active too. */
    keepsEarlierOrdersActive?: boolean,
    /** Reads the users to add among. Left out, they are the user list's own: the active students. */
    readAddableUsers?: UserPageReader,
}

/** What the viewer may do here, by the rule of each entry whose column the rows lay out. */
type Offers = Record<LaidOutKey, boolean>

type MemberManagementKey = 'addMembers' | 'removeMembers' | 'setMemberAdmin' | 'setMemberTitle' | 'destroyMembership'

type MembershipKey = 'addMembers' | 'removeMembers' | 'destroyMembership'

/** The entries whose columns the rows lay out, which the page decides for them all at once. */
type LaidOutKey = Exclude<MemberManagementKey, 'addMembers'>

type AddSubmitter<EntryRule extends Rule, ImplementationParams> =
    Form.BoundSubmitters<GroupMembershipSubmitters<EntryRule, ImplementationParams>['addMembers']>

/** The submitters of the titles and the admins, which a type whose titles and admins are not set by hand lacks. */
type TitleSubmitters<EntryRule extends Rule, ImplementationParams> =
    Pick<GroupMemberSubmitters<EntryRule, ImplementationParams>, 'setMemberAdmin' | 'setMemberTitle'>

/**
 * Removing deactivates the membership rather than deleting it, so the group's history of the order stays
 * intact - which is why a removed member goes inactive here rather than disappearing.
 */
function GroupMembers<
    EntryRule extends Rule,
    ImplementationParams,
    ReorderRule extends Rule,
    ReorderImplementationParams,
>({
    groupId,
    groupOrder,
    orders,
    hidesInactiveByDefault = false,
    keepsEarlierOrdersActive = false,
    readAddableUsers,
    submitters,
    titleSubmitters,
    reorder,
    offers,
}: ManageGroupMembersProps & {
    submitters: Form.BoundSubmitters<GroupMembershipSubmitters<EntryRule, ImplementationParams>>,
    titleSubmitters?: Form.BoundSubmitters<TitleSubmitters<EntryRule, ImplementationParams>>,
    reorder?: Form.BoundSubmitters<ReorderGroupMembersSubmitter<ReorderRule, ReorderImplementationParams>>,
    offers: Offers,
}) {
    const [pickedOrder, setSelectedOrder] = useState(groupOrder)
    // An order whose last membership was deleted is no longer one of the group's.
    const selectedOrder = orders.some(order => order.order === pickedOrder) ? pickedOrder : groupOrder
    const [showsInactive, setShowsInactive] = useState(false)
    const addPopUpKey: PopUpKeyType = `Add members to group ${groupId} order ${selectedOrder}`
    const addAtTypedOrderPopUpKey: PopUpKeyType = `Add members to group ${groupId} at a typed order`

    const offersInactiveSwitch = hidesInactiveByDefault && selectedOrder === groupOrder
    const hidesInactive = offersInactiveSwitch && !showsInactive
    // The same lists across renders, since the reorderable list starts over when it is given another.
    const membersOfOrder = useMemo(
        () => orders.find(order => order.order === selectedOrder)?.members ?? [],
        [orders, selectedOrder],
    )
    const members = useMemo(
        () => (hidesInactive ? membersOfOrder.filter(member => member.active) : membersOfOrder),
        [membersOfOrder, hidesInactive],
    )
    const shownUserIds = useMemo(() => members.map(member => member.userId), [members])
    const membersById = new Map(membersOfOrder.map(member => [member.userId, member]))
    const params = { groupId, order: selectedOrder }

    // Removing and deleting share a column, so a row needs no more width for the one than for the other.
    const takesOut = offers.removeMembers || offers.destroyMembership
    // Every row is its own grid, so the columns only line up across rows if they are all laid out
    // against the same track list. The actions that are not offered at all drop their column rather
    // than leaving a gap.
    const memberColumns = [
        ...(reorder ? [{ track: '1.5rem', minRem: 1.5 }] : []),
        { track: 'minmax(6rem, 1fr)', minRem: 6 },
        offers.setMemberTitle ? { track: '20rem', minRem: 20 } : { track: 'minmax(6rem, 1fr)', minRem: 6 },
        { track: '9rem', minRem: 9 },
        ...(offers.setMemberAdmin ? [{ track: '10.5rem', minRem: 10.5 }] : []),
        ...(takesOut ? [{ track: '6rem', minRem: 6 }] : []),
    ]
    const columnStyle = { '--member-columns': memberColumns.map(column => column.track).join(' ') } as CSSProperties
    // The tracks, the gap-4 between them and the px-4 around them.
    const rowMinRem = memberColumns.reduce((sum, column) => sum + column.minRem, 0) + memberColumns.length - 1 + 2
    const stacking = stackingFor(rowMinRem)
    const memberRowClassName = `
        grid grid-cols-(--member-columns) items-center gap-4 py-2 px-4 rounded-round layer
        ${stacking.row}
        [&_p:empty]:min-h-0 [&_p:empty]:m-0
    `

    const memberCells = (member: ManageGroupMembersMember) => (
        <>
            <span className="min-w-0 text-base-content truncate">{member.name}</span>
            {offers.setMemberTitle && titleSubmitters ? (
                <Form.Form
                    submitter={Form.under(titleSubmitters, 'setMemberTitle')}
                    params={params}
                    defaultValues={{ userId: member.userId, title: member.title }}
                    className="
                        flex flex-row items-center gap-2 w-auto!
                        [&>*:last-child]:mt-0
                    "
                    submitButton={false}
                    submitColor="neutral"
                    refreshOnSuccess
                />
            ) : (
                <span className="text-base-content/80 text-s">{member.title}</span>
            )}
            <span className="flex gap-1">
                {member.admin && <span className="
                    px-2 rounded-round border text-s whitespace-nowrap border-primary text-primary
                ">Administrator</span>}
                {!member.active && <span className="
                    px-2 rounded-round border text-s whitespace-nowrap border-base-content/80 text-base-content/80
                ">Inaktiv</span>}
            </span>
            {/* The action cells are rendered even when this member cannot use them,
                so that a row without them keeps the grid's columns. */}
            {offers.setMemberAdmin && titleSubmitters && (
                <span className="
                    min-w-0
                    [&_button]:w-full
                    [&>*:last-child]:mt-0
                ">
                    <Form.Form
                        submitter={Form.under(titleSubmitters, 'setMemberAdmin')}
                        params={params}
                        defaultValues={{ userId: member.userId, admin: !member.admin }}
                        submitText={member.admin ? 'Fjern admin' : 'Gjør til admin'}
                        submitColor="neutral"
                        refreshOnSuccess
                    />
                </span>
            )}
            {takesOut && (
                <span className="
                    flex flex-col gap-1 min-w-0
                    [&_button]:w-full
                    [&>*]:mt-0
                ">
                    {member.active && (
                        <Form.Form
                            submitter={Form.under(submitters, 'removeMembers')}
                            params={params}
                            defaultValues={{ userIds: [member.userId] }}
                            submitText="Fjern"
                            submitColor="error"
                            refreshOnSuccess
                            confirmation={{
                                confirm: true,
                                text: `Fjerne ${member.name} fra gruppen i orden `
                                    + `${selectedOrder}? Medlemskapet blir satt inaktivt.`
                            }}
                        />
                    )}
                    <Form.Form
                        submitter={Form.under(submitters, 'destroyMembership')}
                        params={params}
                        defaultValues={{ userId: member.userId }}
                        submitText="Slett"
                        submitColor="neutral"
                        refreshOnSuccess
                        confirmation={{ confirm: true, text: destroyConfirmation(member, selectedOrder) }}
                    />
                </span>
            )}
        </>
    )

    return (
        <div className="@container flex flex-col gap-4">
            <div className="flex flex-col gap-1 items-start">
                <SelectNumber
                    name={`order-of-group-${groupId}`}
                    label="Orden"
                    value={selectedOrder}
                    onChange={setSelectedOrder}
                    options={orders.map(order => ({
                        value: order.order,
                        label: order.order === groupOrder
                            ? `${order.order} (gruppens orden)`
                            : `${order.order}`,
                        key: `${order.order}`,
                    }))}
                />
                {offersInactiveSwitch && (
                    <Checkbox
                        name={`shows-inactive-${groupId}`}
                        label={`Vis også de inaktive i orden ${selectedOrder}`}
                        checked={showsInactive}
                        onChange={() => setShowsInactive(!showsInactive)}
                    />
                )}
                {selectedOrder !== groupOrder && !keepsEarlierOrdersActive && (
                    <p className="text-base-content/80 text-s">
                        Orden {selectedOrder} er historikk - gruppen selv står i orden {groupOrder}.
                        Medlemmer som legges til her blir lagt til som inaktive medlemskap.
                    </p>
                )}
            </div>

            <Form.Allowed submitter={Form.under(submitters, 'addMembers')}>
                <div className="flex flex-wrap gap-2">
                    <PopUp
                        key={selectedOrder}
                        popUpKey={addPopUpKey}
                        showButtonClass={buttonClassName({ color: 'neutral', size: 's' })}
                        showButtonContent={<>Legg til medlemmer i orden {selectedOrder}</>}
                    >
                        <div className="flex flex-col gap-2 min-w-[min(80vw,700px)]">
                            <AddMembers
                                submitter={Form.under(submitters, 'addMembers')}
                                groupId={groupId}
                                order={selectedOrder}
                                popUpKey={addPopUpKey}
                                readPage={readAddableUsers}
                            />
                        </div>
                    </PopUp>
                    <PopUp
                        popUpKey={addAtTypedOrderPopUpKey}
                        showButtonClass={buttonClassName({ color: 'neutral', size: 's' })}
                        showButtonContent={<>Legg til medlemmer i en annen orden</>}
                    >
                        <AddMembersAtTypedOrder
                            submitter={Form.under(submitters, 'addMembers')}
                            groupId={groupId}
                            groupOrder={groupOrder}
                            popUpKey={addAtTypedOrderPopUpKey}
                            readPage={readAddableUsers}
                            keepsEarlierOrdersActive={keepsEarlierOrdersActive}
                            onAdded={setSelectedOrder}
                        />
                    </PopUp>
                </div>
            </Form.Allowed>

            {members.length === 0 ? (
                <p className="text-base-content/80 italic">
                    Gruppen har ingen {membersOfOrder.length ? 'aktive medlemmer' : 'medlemskap'} i orden {selectedOrder}.
                </p>
            ) : (
                <div className="flex flex-col gap-1">
                    <div className={`
                        grid grid-cols-(--member-columns) items-center gap-4 px-4 text-base-content/80 text-s
                        ${stacking.header}
                    `} style={columnStyle}>
                        {reorder && <span />}
                        <span>Navn</span>
                        <span>Tittel</span>
                        <span>Status</span>
                        {offers.setMemberAdmin && <span />}
                        {takesOut && <span />}
                    </div>
                    {reorder ? (
                        <Form.Form
                            submitter={reorder}
                            params={params}
                            autosave
                            errorRoom={false}
                            refreshOnSuccess
                            defaultValues={{ userIds: membersOfOrder.map(member => member.userId) }}
                            props={{
                                shown: shownUserIds,
                                itemClassName: memberRowClassName,
                                itemStyle: columnStyle,
                                renderItem: (userId, { handle }) => {
                                    const member = membersById.get(userId)
                                    return member && <>{handle}{memberCells(member)}</>
                                },
                            }}
                        />
                    ) : members.map(member => (
                        <div className={memberRowClassName} style={columnStyle} key={member.userId}>
                            {memberCells(member)}
                        </div>
                    ))}
                </div>
            )}
        </div>
    )
}

/**
 * Picks users in a user list of the form's own and adds them to the group at the order. Adding to an order
 * below the group's own gives an inactive membership, since a group migrated by hand holds no active
 * memberships below its own order. A group type that follows Omega's order keeps them active, which its
 * mount says with `keepsEarlierOrdersActive`.
 */
function AddMembers<EntryRule extends Rule, ImplementationParams>({
    submitter,
    groupId,
    order,
    popUpKey,
    readPage,
    onAdded,
}: {
    submitter: AddSubmitter<EntryRule, ImplementationParams>,
    groupId: number,
    order: number,
    popUpKey: PopUpKeyType,
    readPage: UserPageReader | undefined,
    onAdded?: () => void,
}) {
    return <Form.Form
        submitter={submitter}
        params={{ groupId, order }}
        defaultValues={{ userIds: [] }}
        submitButton={false}
        refreshOnSuccess
        closePopUpOnSuccess={popUpKey}
        props={{ order, readPage, onAdded }}
    />
}

/**
 * The order picker lists only the orders the group has memberships in, so this is how the first member of any
 * other order is added: the order is typed, up to the group's own, and the users are picked for it.
 */
function AddMembersAtTypedOrder<EntryRule extends Rule, ImplementationParams>({
    submitter,
    groupId,
    groupOrder,
    popUpKey,
    readPage,
    keepsEarlierOrdersActive,
    onAdded,
}: {
    submitter: AddSubmitter<EntryRule, ImplementationParams>,
    groupId: number,
    groupOrder: number,
    popUpKey: PopUpKeyType,
    readPage: UserPageReader | undefined,
    keepsEarlierOrdersActive: boolean,
    onAdded: (order: number) => void,
}) {
    const [typed, setTyped] = useState('')
    const order = orderOf(typed, groupOrder)

    return (
        <div className="flex flex-col gap-2 min-w-[min(80vw,700px)]">
            <NumberInput label="Orden" min={1} max={groupOrder} onChange={event => setTyped(event.target.value)} />
            <p className="text-base-content/80 text-s">
                Velg en orden til og med gruppens egen, {groupOrder}.
                {!keepsEarlierOrdersActive && ' I en tidligere orden blir medlemmene lagt til som inaktive medlemskap.'}
            </p>
            {typed.trim() !== '' && order === null && (
                <p className="text-error text-s" role="alert">Ordenen må være et helt tall fra 1 til {groupOrder}.</p>
            )}
            {order !== null && (
                <AddMembers
                    submitter={submitter}
                    groupId={groupId}
                    order={order}
                    popUpKey={popUpKey}
                    readPage={readPage}
                    onAdded={() => onAdded(order)}
                />
            )}
        </div>
    )
}

/** The order typed, when it is one the group can have memberships in. */
function orderOf(typed: string, groupOrder: number) {
    const order = Number(typed)
    return typed.trim() !== '' && Number.isInteger(order) && order >= 1 && order <= groupOrder ? order : null
}

function destroyConfirmation(member: ManageGroupMembersMember, order: number) {
    const kept = member.active
        ? `Har ${member.name} gått ut av gruppen, bruk «Fjern» i stedet: da står medlemskapet igjen i gruppens historikk.`
        : 'Det er inaktivt og står i gruppens historikk.'
    return `Slette medlemskapet til ${member.name} i orden ${order} for godt? ${kept} `
        + '«Slett» er for et medlemskap som aldri skulle vært der, og kan ikke angres.'
}

function stackingFor(rowMinRem: number) {
    // A column set not listed stacks at the next listed width up, a little early. One past the widest needs its own.
    return stackings.find(stacking => stacking.belowRem >= rowMinRem) ?? stackings[stackings.length - 1]
}

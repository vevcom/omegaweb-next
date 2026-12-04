'use client'
import { ReorderGroupMembersField, ReorderGroupMembersSubSubmitter } from './reorderGroupMembersSubSubmitter'
import {
    AddGroupMembersAllowed,
    AddGroupMembersField,
    AddGroupMembersStep,
    AddGroupMembersSubSubmitter,
    AddGroupMembersValues,
    DestroyGroupMembershipField,
    DestroyGroupMembershipSubSubmitter,
    RemoveGroupMembersField,
    RemoveGroupMembersSubSubmitter,
    SetGroupMemberAdminField,
    SetGroupMemberAdminSubSubmitter,
    SetGroupMemberTitleField,
    SetGroupMemberTitleSubSubmitter,
} from './groupMemberManagementSubSubmitters'
import { buttonClassName } from '@/components/UI/buttonClassName'
import { Form } from '@/components/Form/Declared/Form'
import PopUp from '@/components/PopUp/PopUp'
import NumberInput from '@/components/UI/NumberInput'
import Checkbox from '@/components/UI/Checkbox'
import { SelectNumber } from '@/components/UI/Select'
import { useMemo, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { AuthorizerDataInput, ImplementedCapabilities } from '@/hooks/useCapability'
import type { groupMemberManagementContract } from '@/services/groups/contract'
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
 * The management of a group's members, from the capabilities of a group type's implementation of
 * `groupMemberManagementContract`. `ManageGroupMembers` is given the rules' data once, and what its page
 * decided of each, which lays out its columns. Each of its forms stands inside the type's submitter of its
 * entry and shows to those its rule lets in. A page that lays out more with the members, shown by one of
 * those rules, places `Submitters` around it and `Members` inside.
 */
export function implementManageGroupMembers<EntryRule extends Rule>({ capabilities }: {
    capabilities: ManageGroupMembersCapabilities<EntryRule>,
}) {
    const AddMembersSubmitter = AddGroupMembersSubSubmitter.implement(capabilities.addMembers)
    const RemoveMembersSubmitter = RemoveGroupMembersSubSubmitter.implement(capabilities.removeMembers)
    const SetMemberAdminSubmitter = SetGroupMemberAdminSubSubmitter.implement(capabilities.setMemberAdmin)
    const SetMemberTitleSubmitter = SetGroupMemberTitleSubSubmitter.implement(capabilities.setMemberTitle)
    const DestroyMembershipSubmitter = DestroyGroupMembershipSubSubmitter.implement(capabilities.destroyMembership)

    function ManageGroupMembers(props: OwnerProps<EntryRule, LaidOutKey>) {
        return <Submitters {...props}>
            <Members {...props} />
        </Submitters>
    }

    /** The type's submitter of each entry, given the rules' data once, around what the page lays out. */
    function Submitters(props: AuthorizerDataInput<EntryRule> & { children: ReactNode }) {
        return <AddMembersSubmitter {...props}>
            <RemoveMembersSubmitter {...props}>
                <SetMemberAdminSubmitter {...props}>
                    <SetMemberTitleSubmitter {...props}>
                        <DestroyMembershipSubmitter {...props}>
                            {props.children}
                        </DestroyMembershipSubmitter>
                    </SetMemberTitleSubmitter>
                </SetMemberAdminSubmitter>
            </RemoveMembersSubmitter>
        </AddMembersSubmitter>
    }

    return { ManageGroupMembers, Submitters, Members } as const
}

/**
 * The management of a group's members for a group type whose members' titles and admins are not set by
 * hand, as a study programme's, whose memberships follow Feide: it adds, removes and deletes memberships.
 */
export function implementManageGroupMemberships<EntryRule extends Rule>({ capabilities }: {
    capabilities: ManageGroupMembershipsCapabilities<EntryRule>,
}) {
    const AddMembersSubmitter = AddGroupMembersSubSubmitter.implement(capabilities.addMembers)
    const RemoveMembersSubmitter = RemoveGroupMembersSubSubmitter.implement(capabilities.removeMembers)
    const DestroyMembershipSubmitter = DestroyGroupMembershipSubSubmitter.implement(capabilities.destroyMembership)

    function ManageGroupMembers(props: OwnerProps<EntryRule, Exclude<MembershipKey, 'addMembers'>>) {
        const { allowed } = props
        const offers = {
            removeMembers: allowed.removeMembers.authorized,
            setMemberAdmin: false,
            setMemberTitle: false,
            destroyMembership: allowed.destroyMembership.authorized,
        }
        return <AddMembersSubmitter {...props}>
            <RemoveMembersSubmitter {...props}>
                <DestroyMembershipSubmitter {...props}>
                    <GroupMembers {...props} offers={offers} />
                </DestroyMembershipSubmitter>
            </RemoveMembersSubmitter>
        </AddMembersSubmitter>
    }

    return { ManageGroupMembers } as const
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
    /**
     * The members can be dragged into the order they are listed in, saved by the group type's submitter of
     * `ReorderGroupMembersSubSubmitter` placed around this.
     */
    reordersMembers?: boolean,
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

/** What the type's page gives: the rules' data, and what it decided of each entry whose column the rows lay out. */
type OwnerProps<EntryRule extends Rule, Key extends MemberManagementKey> =
    & AuthorizerDataInput<EntryRule>
    & ManageGroupMembersProps
    & { allowed: AllowedCapabilitiesJsObject<Key> }

/** The capabilities of a type's implementation of `groupMemberManagementContract`, as `defineCapabilities` gives them. */
export type ManageGroupMembersCapabilities<EntryRule extends Rule> =
    ImplementedCapabilities<typeof groupMemberManagementContract, MemberManagementKey, EntryRule>

/** Those of a type that offers only who is a member, whose titles and admins have no actions. */
export type ManageGroupMembershipsCapabilities<EntryRule extends Rule> =
    ImplementedCapabilities<typeof groupMemberManagementContract, MembershipKey, EntryRule>

/** The members and their forms, inside the type's `Submitters`. */
function Members(props: ManageGroupMembersProps & { allowed: AllowedCapabilitiesJsObject<LaidOutKey> }) {
    const { allowed } = props
    const offers = {
        removeMembers: allowed.removeMembers.authorized,
        setMemberAdmin: allowed.setMemberAdmin.authorized,
        setMemberTitle: allowed.setMemberTitle.authorized,
        destroyMembership: allowed.destroyMembership.authorized,
    }
    return <GroupMembers {...props} offers={offers} />
}

/**
 * Removing deactivates the membership rather than deleting it, so the group's history of the order stays
 * intact - which is why a removed member goes inactive here rather than disappearing.
 */
function GroupMembers({
    groupId,
    groupOrder,
    orders,
    reordersMembers = false,
    hidesInactiveByDefault = false,
    keepsEarlierOrdersActive = false,
    readAddableUsers,
    offers,
}: ManageGroupMembersProps & { offers: Offers }) {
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
        ...(reordersMembers ? [{ track: '1.5rem', minRem: 1.5 }] : []),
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
            {offers.setMemberTitle ? (
                <SetGroupMemberTitleSubSubmitter
                    params={params}
                    defaultValues={{ userId: member.userId, title: member.title }}
                    className="
                        flex flex-row items-center gap-2 w-auto!
                        [&>*:last-child]:mt-0
                    "
                    submitButton={false}
                    submitColor="neutral"
                    refreshOnSuccess
                >
                    <SetGroupMemberTitleField kind="hidden" name="userId" label="Medlem" />
                    <SetGroupMemberTitleField
                        kind="string"
                        name="title"
                        label="Tittel"
                        className="w-[12rem]"
                        errorRoom={false}
                    />
                    <Form.SubmitButton className="w-[5.5rem]!">Lagre</Form.SubmitButton>
                </SetGroupMemberTitleSubSubmitter>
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
            {offers.setMemberAdmin && (
                <span className="
                    min-w-0
                    [&_button]:w-full
                    [&>*:last-child]:mt-0
                ">
                    <SetGroupMemberAdminSubSubmitter
                        params={params}
                        defaultValues={{ userId: member.userId, admin: !member.admin }}
                        submitText={member.admin ? 'Fjern admin' : 'Gjør til admin'}
                        submitColor="neutral"
                        refreshOnSuccess
                    >
                        <SetGroupMemberAdminField kind="hidden" name="userId" label="Medlem" />
                        <SetGroupMemberAdminField kind="hidden" name="admin" label="Administrator" />
                    </SetGroupMemberAdminSubSubmitter>
                </span>
            )}
            {takesOut && (
                <span className="
                    flex flex-col gap-1 min-w-0
                    [&_button]:w-full
                    [&>*]:mt-0
                ">
                    {member.active && (
                        <RemoveGroupMembersSubSubmitter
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
                        >
                            <RemoveGroupMembersField kind="hidden" name="userIds" label="Medlem" />
                        </RemoveGroupMembersSubSubmitter>
                    )}
                    <DestroyGroupMembershipSubSubmitter
                        params={params}
                        defaultValues={{ userId: member.userId }}
                        submitText="Slett"
                        submitColor="neutral"
                        refreshOnSuccess
                        confirmation={{ confirm: true, text: destroyConfirmation(member, selectedOrder) }}
                    >
                        <DestroyGroupMembershipField kind="hidden" name="userId" label="Medlem" />
                    </DestroyGroupMembershipSubSubmitter>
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

            <AddGroupMembersAllowed>
                <div className="flex flex-wrap gap-2">
                    <PopUp
                        key={selectedOrder}
                        popUpKey={addPopUpKey}
                        showButtonClass={buttonClassName({ color: 'neutral', size: 's' })}
                        showButtonContent={<>Legg til medlemmer i orden {selectedOrder}</>}
                    >
                        <div className="flex flex-col gap-2 min-w-[min(80vw,700px)]">
                            <AddMembers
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
                            groupId={groupId}
                            groupOrder={groupOrder}
                            popUpKey={addAtTypedOrderPopUpKey}
                            readPage={readAddableUsers}
                            keepsEarlierOrdersActive={keepsEarlierOrdersActive}
                            onAdded={setSelectedOrder}
                        />
                    </PopUp>
                </div>
            </AddGroupMembersAllowed>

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
                        {reordersMembers && <span />}
                        <span>Navn</span>
                        <span>Tittel</span>
                        <span>Status</span>
                        {offers.setMemberAdmin && <span />}
                        {takesOut && <span />}
                    </div>
                    {reordersMembers ? (
                        <ReorderGroupMembersSubSubmitter
                            params={params}
                            autosave
                            errorRoom={false}
                            refreshOnSuccess
                            defaultValues={{ userIds: membersOfOrder.map(member => member.userId) }}
                        >
                            <ReorderGroupMembersField
                                kind="order"
                                name="userIds"
                                label="Rekkefølge"
                                errorRoom={false}
                                shown={shownUserIds}
                                className="flex flex-col gap-1"
                                itemClassName={memberRowClassName}
                                itemStyle={columnStyle}
                                renderItem={(userId, { handle }) => {
                                    const member = membersById.get(userId)
                                    return member && <>{handle}{memberCells(member)}</>
                                }}
                            />
                        </ReorderGroupMembersSubSubmitter>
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
function AddMembers({ groupId, order, popUpKey, readPage, onAdded }: {
    groupId: number,
    order: number,
    popUpKey: PopUpKeyType,
    readPage: UserPageReader | undefined,
    onAdded?: () => void,
}) {
    return <AddGroupMembersSubSubmitter
        params={{ groupId, order }}
        defaultValues={{ userIds: [] }}
        submitButton={false}
        refreshOnSuccess
        closePopUpOnSuccess={popUpKey}
    >
        {onAdded && <AddGroupMembersStep afterSave={onAdded} />}
        <AddGroupMembersValues of={['userIds']}>
            {([userIds]) => userIds && userIds.length > 0 && <Form.SubmitButton>
                Legg til {userIds.length} bruker(e) i orden {order}
            </Form.SubmitButton>}
        </AddGroupMembersValues>
        <AddGroupMembersField kind="users" name="userIds" label="Nye medlemmer" readPage={readPage} />
    </AddGroupMembersSubSubmitter>
}

/**
 * The order picker lists only the orders the group has memberships in, so this is how the first member of any
 * other order is added: the order is typed, up to the group's own, and the users are picked for it.
 */
function AddMembersAtTypedOrder({
    groupId,
    groupOrder,
    popUpKey,
    readPage,
    keepsEarlierOrdersActive,
    onAdded,
}: {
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

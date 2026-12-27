'use client'
import GroupFrame from './GroupFrame'
import {
    AddGroupMembersSubmitter,
    DestroyGroupMembershipSubmitter,
    RemoveGroupMembersSubmitter,
    SetGroupMemberAdminSubmitter,
    SetGroupMemberTitleSubmitter,
} from './GroupMemberManagementSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { buttonClassName } from '@/components/UI/buttonClassName'
import PopUp from '@/components/PopUp/PopUp'
import NumberInput from '@/components/UI/NumberInput'
import Checkbox from '@/components/UI/Checkbox'
import { SelectNumber } from '@/components/UI/Select'
import { groupMembersOrderContract } from '@/services/groups/subservice/contract'
import { useMemo, useState } from 'react'
import type { GroupFrameProps } from './GroupFrame'
import type { groupMemberManagementContract } from '@/services/groups/subservice/contract'
import type { UserPageReader } from '@/contexts/paging/UserPaging'
import type { PopUpKeyType } from '@/contexts/PopUp'
import type { ReactNode } from 'react'

const ReorderGroupMembersSubmitter = Submitter.fromContract(
    { entry: groupMembersOrderContract.reorderMembers, revertToDefaultsOnError: true },
    ({ Field }) => ({ shown, itemClassName, renderItem }: ReorderGroupMembersProps) => <Field
        kind="order"
        name="userIds"
        label="Rekkefølge"
        errorRoom={false}
        shown={shown}
        className="flex flex-col gap-1"
        itemClassName={itemClassName}
        renderItem={renderItem}
    />,
)

/**
 * Every row is a grid of its own, so the columns line up across rows only if all are laid out against the same
 * tracks. A column is there when its heading is, which stands in the gate of its form, and the list gives the
 * column its track by that heading, so a column no one here may use leaves no gap.
 */
const memberListClassName = `
    group/members flex flex-col gap-1
    [--member-columns:var(--m-handle,)_minmax(6rem,1fr)_var(--m-title,minmax(6rem,1fr))_9rem_var(--m-admin,)_var(--m-out,)]
    has-[[data-handle]]:[--m-handle:1.5rem]
    has-[[data-title-form]]:[--m-title:20rem]
    has-[[data-admin]]:[--m-admin:10.5rem]
    has-[[data-out]]:[--m-out:6rem]
`

/**
 * The rows stack by the width of the component, not the screen, since it is mounted in columns of many widths: at
 * the least width their columns need, rounded up to 32rem, 57.5rem or 60rem. The class names are whole for Tailwind.
 */
const memberRowStackingClassName = `
    @max-[32rem]:grid-cols-1 @max-[32rem]:gap-2
    group-has-[[data-title-form]]/members:@max-[57.5rem]:grid-cols-1
    group-has-[[data-title-form]]/members:@max-[57.5rem]:gap-2
    group-has-[[data-admin]]/members:@max-[57.5rem]:grid-cols-1 group-has-[[data-admin]]/members:@max-[57.5rem]:gap-2
    group-has-[[data-handle]~[data-out]]/members:@max-[57.5rem]:grid-cols-1
    group-has-[[data-handle]~[data-out]]/members:@max-[57.5rem]:gap-2
    group-has-[[data-handle]~[data-title-form]~[data-admin]~[data-out]]/members:@max-[60rem]:grid-cols-1
    group-has-[[data-handle]~[data-title-form]~[data-admin]~[data-out]]/members:@max-[60rem]:gap-2
`
const memberHeaderStackingClassName = `
    @max-[32rem]:hidden
    group-has-[[data-title-form]]/members:@max-[57.5rem]:hidden
    group-has-[[data-admin]]/members:@max-[57.5rem]:hidden
    group-has-[[data-handle]~[data-out]]/members:@max-[57.5rem]:hidden
    group-has-[[data-handle]~[data-title-form]~[data-admin]~[data-out]]/members:@max-[60rem]:hidden
`

/**
 * The management of a group's members, given a group type's capabilities of `groupMemberManagementContract`, shown
 * to those who may add or remove members, in the frame when it is given one. Each of its forms, and the column it
 * stands in, shows to those its authorizer lets in. Given `reorder`, the type's capability of its members' order,
 * those its authorizer lets in drag the members into the order they are listed in.
 */
export function ManageGroupMembers({ capabilities, reorder, frame, ...props }: ManageGroupMembersProps & {
    capabilities: ClientCapabilities.Of<typeof groupMemberManagementContract>,
    reorder?: ClientCapabilities.Of<typeof groupMembersOrderContract.reorderMembers>,
}) {
    return <MembersAllowed capabilities={capabilities} frame={frame}>
        <GroupMembers {...props} capabilities={capabilities} titleCapabilities={capabilities} reorder={reorder} />
    </MembersAllowed>
}

/**
 * The management of a group's members for a group type whose members' titles and admins are not set by
 * hand, as a study programme's, whose memberships follow Feide: it adds, removes and deletes memberships.
 */
export function ManageGroupMemberships({ capabilities, frame, ...props }: ManageGroupMembersProps & {
    capabilities: ClientCapabilities.Of<typeof groupMemberManagementContract, MembershipKey>,
}) {
    return <MembersAllowed capabilities={capabilities} frame={frame}>
        <GroupMembers {...props} capabilities={capabilities} />
    </MembersAllowed>
}

type ManageGroupMembersMember = {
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
    /** What the page shows the members in. Left out, they stand alone. */
    frame?: GroupFrameProps,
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

/** The members shown of the order, which the others keep their places among, and how each row is drawn. */
type ReorderGroupMembersProps = {
    shown: readonly number[],
    itemClassName: string,
    renderItem: (userId: number, extras: { handle: ReactNode }) => ReactNode,
}

type MembershipKey = 'addMembers' | 'removeMembers' | 'destroyMembership'

/** The entries of the titles and the admins, which a type whose titles and admins are not set by hand lacks. */
type TitleKey = 'setMemberAdmin' | 'setMemberTitle'

function MembersAllowed({ capabilities, frame, children }: {
    capabilities: ClientCapabilities.Of<typeof groupMemberManagementContract, 'addMembers' | 'removeMembers'>,
    frame: GroupFrameProps | undefined,
    children: ReactNode,
}) {
    return <Form.Allowed anyOf={[
        Submitter.setCapability(AddGroupMembersSubmitter, ClientCapabilities.under(capabilities, 'addMembers')),
        Submitter.setCapability(RemoveGroupMembersSubmitter, ClientCapabilities.under(capabilities, 'removeMembers')),
    ]}>
        {frame ? <GroupFrame {...frame}>{children}</GroupFrame> : children}
    </Form.Allowed>
}

/**
 * Removing deactivates the membership rather than deleting it, so the group's history of the order stays
 * intact - which is why a removed member goes inactive here rather than disappearing.
 */
function GroupMembers({
    groupId,
    groupOrder,
    orders,
    hidesInactiveByDefault = false,
    keepsEarlierOrdersActive = false,
    readAddableUsers,
    capabilities,
    titleCapabilities,
    reorder,
}: Omit<ManageGroupMembersProps, 'frame'> & {
    capabilities: ClientCapabilities.Of<typeof groupMemberManagementContract, MembershipKey>,
    titleCapabilities?: ClientCapabilities.Of<typeof groupMemberManagementContract, TitleKey>,
    reorder?: ClientCapabilities.Of<typeof groupMembersOrderContract.reorderMembers>,
}) {
    const addMembers = Submitter.setCapability(
        AddGroupMembersSubmitter,
        ClientCapabilities.under(capabilities, 'addMembers'),
    )
    const removeMembers = Submitter.setCapability(
        RemoveGroupMembersSubmitter,
        ClientCapabilities.under(capabilities, 'removeMembers'),
    )
    const destroyMembership = Submitter.setCapability(
        DestroyGroupMembershipSubmitter,
        ClientCapabilities.under(capabilities, 'destroyMembership'),
    )
    const setMemberTitle = titleCapabilities
        && Submitter.setCapability(
            SetGroupMemberTitleSubmitter,
            ClientCapabilities.under(titleCapabilities, 'setMemberTitle'),
        )
    const setMemberAdmin = titleCapabilities
        && Submitter.setCapability(
            SetGroupMemberAdminSubmitter,
            ClientCapabilities.under(titleCapabilities, 'setMemberAdmin'),
        )
    const reorderMembers = reorder && Submitter.setCapability(ReorderGroupMembersSubmitter, reorder)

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

    const memberRowClassName = `
        grid grid-cols-(--member-columns) items-center gap-4 py-2 px-4 rounded-round layer
        ${memberRowStackingClassName}
        [&_p:empty]:min-h-0 [&_p:empty]:m-0
    `
    const memberCells = (member: ManageGroupMembersMember) => (
        <>
            <span className="min-w-0 text-base-content truncate">{member.name}</span>
            {setMemberTitle ? (
                <Form.Form
                    submitter={Submitter.bind(setMemberTitle, { params })}
                    defaultValues={{ userId: member.userId, title: member.title }}
                    className="
                        flex flex-row items-center gap-2 w-auto!
                        [&>*:last-child]:mt-0
                    "
                    submitButton={false}
                    submitColor="neutral"
                    refreshOnSuccess
                    fallback={titleText(member)}
                />
            ) : titleText(member)}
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
            {setMemberAdmin && <Form.Allowed submitter={setMemberAdmin}>
                <span className="
                    min-w-0
                    [&_button]:w-full
                    [&>*:last-child]:mt-0
                ">
                    <Form.Form
                        submitter={Submitter.bind(setMemberAdmin, { params })}
                        defaultValues={{ userId: member.userId, admin: !member.admin }}
                        submitText={member.admin ? 'Fjern admin' : 'Gjør til admin'}
                        submitColor="neutral"
                        refreshOnSuccess
                        confirmation={member.admin ? {
                            confirm: true,
                            text: `Fjerne ${member.name} som administrator av gruppen i orden ${selectedOrder}?`,
                        } : undefined}
                    />
                </span>
            </Form.Allowed>}
            {/* Removing and deleting share a column, so a row needs no more width for the one than for the other. */}
            <Form.Allowed anyOf={[removeMembers, destroyMembership]}>
                <span className="
                    flex flex-col gap-1 min-w-0
                    [&_button]:w-full
                    [&>*]:mt-0
                ">
                    {member.active && (
                        <Form.Form
                            submitter={Submitter.bind(removeMembers, { params })}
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
                        submitter={Submitter.bind(destroyMembership, { params })}
                        defaultValues={{ userId: member.userId }}
                        submitText="Slett"
                        submitColor="neutral"
                        refreshOnSuccess
                        confirmation={{ confirm: true, text: destroyConfirmation(member, selectedOrder) }}
                    />
                </span>
            </Form.Allowed>
        </>
    )
    const plainRows = members.map(member => (
        <div className={memberRowClassName} key={member.userId}>
            {memberCells(member)}
        </div>
    ))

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

            <Form.Allowed submitter={addMembers}>
                <div className="flex flex-wrap gap-2">
                    <PopUp
                        key={selectedOrder}
                        popUpKey={addPopUpKey}
                        showButtonClass={buttonClassName({ color: 'neutral', size: 's' })}
                        showButtonContent={<>Legg til medlemmer i orden {selectedOrder}</>}
                    >
                        <div className="flex flex-col gap-2 min-w-[min(80vw,700px)]">
                            <AddMembers
                                submitter={addMembers}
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
                            submitter={addMembers}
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
                <div className={memberListClassName}>
                    <div className={`
                        grid grid-cols-(--member-columns) items-center gap-4 px-4 text-base-content/80 text-s
                        ${memberHeaderStackingClassName}
                    `}>
                        {reorderMembers && <Form.Allowed submitter={reorderMembers}>
                            <span data-handle />
                        </Form.Allowed>}
                        <span>Navn</span>
                        {setMemberTitle ? <Form.Allowed submitter={setMemberTitle} fallback={<span>Tittel</span>}>
                            <span data-title-form>Tittel</span>
                        </Form.Allowed> : <span>Tittel</span>}
                        <span>Status</span>
                        {setMemberAdmin && <Form.Allowed submitter={setMemberAdmin}>
                            <span data-admin />
                        </Form.Allowed>}
                        <Form.Allowed anyOf={[removeMembers, destroyMembership]}><span data-out /></Form.Allowed>
                    </div>
                    {reorderMembers ? (
                        <Form.Form
                            submitter={Submitter.bind(reorderMembers, { params })}
                            autosave
                            errorRoom={false}
                            refreshOnSuccess
                            defaultValues={{ userIds: membersOfOrder.map(member => member.userId) }}
                            props={{
                                shown: shownUserIds,
                                itemClassName: memberRowClassName,
                                renderItem: (userId, { handle }) => {
                                    const member = membersById.get(userId)
                                    return member && <>{handle}{memberCells(member)}</>
                                },
                            }}
                            fallback={plainRows}
                        />
                    ) : plainRows}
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
function AddMembers({
    submitter,
    groupId,
    order,
    popUpKey,
    readPage,
    onAdded,
}: {
    submitter: Submitter.WithCapability<typeof AddGroupMembersSubmitter>,
    groupId: number,
    order: number,
    popUpKey: PopUpKeyType,
    readPage: UserPageReader | undefined,
    onAdded?: () => void,
}) {
    return <Form.Form
        submitter={Submitter.bind(submitter, { params: { groupId, order } })}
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
function AddMembersAtTypedOrder({
    submitter,
    groupId,
    groupOrder,
    popUpKey,
    readPage,
    keepsEarlierOrdersActive,
    onAdded,
}: {
    submitter: Submitter.WithCapability<typeof AddGroupMembersSubmitter>,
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

function titleText(member: ManageGroupMembersMember) {
    return <span className="text-base-content/80 text-s">{member.title}</span>
}

'use client'
import { Form } from '@/components/Form/Form'
import Checkbox from '@/components/UI/Checkbox'
import NumberInput from '@/components/UI/NumberInput'
import useAction from '@/hooks/capabilities/useAction'
import { useDebounce } from '@/hooks/useDebounce'
import { hasShapeOf } from '@/lib/fields/hasShapeOf'
import { groupTypesConfig } from '@/services/groups/constants'
import { revueGroupDataFieldSchemas } from '@/services/revue/groups/schemas'
import { revueGroupClientCapabilities } from '@/capabilities/revue/groups/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { RevueGroupsForNewRevue } from '@/services/revue/groups/types'
import type { ComponentProps, ReactNode } from 'react'
import type { z } from 'zod'

const { groupsAtOrders } = revueGroupDataFieldSchemas.shape

/**
 * The order a revue group is put in a revue at, with who its members in the revue would be at that order, so an
 * order chosen wrong shows before it is saved. It starts at the group's own order when it is shown for a group,
 * so it is keyed by the group where the group can be picked.
 */
export const revueGroupOrderKind = Form.defineKind.controlled<RevueGroupOrderSpec>(undefined, RevueGroupOrderInput)

/** The same order of a group ticked for a new revue, which starts where the tick put it. */
export const tickedRevueGroupOrderKind = Form.defineKind.controlled<TickedRevueGroupOrderSpec>(
    undefined,
    TickedRevueGroupOrderInput,
)

/**
 * The groups a new revue starts with, none to begin with, each ticked at its own order. It writes each group
 * ticked with its order, and below a ticked group what `renderOrder` gives, where its order is changed.
 */
export const revueGroupsAtOrdersKind = Form.defineKind.controlled<RevueGroupsAtOrdersSpec>(
    [],
    RevueGroupsAtOrdersInput,
    { label: 'Grupper' },
)

type RevueGroupOrderSpec = { writes: number | null, props: { revueGroupId: number, defaultOrder: number } }

type TickedRevueGroupOrderSpec = { writes: number | null, props: { revueGroupId: number } }

type RevueGroupsAtOrdersSpec = {
    writes: GroupAtOrder[],
    props: { groups: RevueGroupsForNewRevue, renderOrder: (group: RevueGroupForNewRevue) => ReactNode },
}

type RevueGroupForNewRevue = RevueGroupsForNewRevue['groups'][number]

type GroupAtOrder = z.input<typeof groupsAtOrders>[number]

type Preview = { key: string, members: { name: string, title: string }[] | null }

function RevueGroupOrderInput(
    { label, field, revueGroupId, defaultOrder }:
        ComponentProps<Parameters<typeof Form.defineKind.controlled<RevueGroupOrderSpec>>[1]>
) {
    const shownFor = useRef<number | null>(null)
    useLayoutEffect(() => {
        if (shownFor.current === revueGroupId) return
        shownFor.current = revueGroupId
        field.setShown(defaultOrder)
    })

    return <OrderWithMembers
        name={field.name}
        label={label}
        revueGroupId={revueGroupId}
        previewFrom={defaultOrder}
        order={field.value}
        onOrder={field.set}
        onLeave={field.leave}
    />
}

function TickedRevueGroupOrderInput(
    { label, field, revueGroupId }:
        ComponentProps<Parameters<typeof Form.defineKind.controlled<TickedRevueGroupOrderSpec>>[1]>
) {
    return <OrderWithMembers
        name={field.name}
        label={label}
        revueGroupId={revueGroupId}
        previewFrom={typeof field.value === 'number' ? field.value : null}
        order={field.value}
        onOrder={field.set}
        onLeave={field.leave}
    />
}

function RevueGroupsAtOrdersInput(
    { label, field, groups: { groups, previousRevue }, renderOrder }:
        ComponentProps<Parameters<typeof Form.defineKind.controlled<RevueGroupsAtOrdersSpec>>[1]>
) {
    const ticked = hasShapeOf(groupsAtOrders, field.value) ? field.value : []
    const toggle = (group: RevueGroupForNewRevue) => field.set(
        ticked.some(({ revueGroupId }) => revueGroupId === group.id)
            ? ticked.filter(({ revueGroupId }) => revueGroupId !== group.id)
            : [...ticked, { revueGroupId: group.id, order: group.order }]
    )

    return <ul aria-label={label} className="m-0 p-0 list-none flex flex-col">
        {groups.map(group => <li key={group.id} className="flex flex-col gap-2 py-2 border-t border-base-300">
            <Checkbox
                label={`${group.name} (${groupTypesConfig[group.type].name.toLowerCase()}${
                    group.pensioned ? ', pensjonert' : ''
                })`}
                checked={ticked.some(({ revueGroupId }) => revueGroupId === group.id)}
                onChange={() => toggle(group)}
            />
            {previousRevue && group.orderInPreviousRevue !== null && <span className="ml-7 text-s text-base-content/80">
                I {previousRevue.name} i orden {group.orderInPreviousRevue}
            </span>}
            {ticked.some(({ revueGroupId }) => revueGroupId === group.id) && renderOrder(group)}
        </li>)}
    </ul>
}

/**
 * The input of a group's order, emptied as null, and below it who the group's members would be at that order,
 * from `previewFrom` until another order is typed.
 */
function OrderWithMembers({ name, label, revueGroupId, previewFrom, order, onOrder, onLeave }: {
    name: string,
    label: string,
    revueGroupId: number,
    previewFrom: number | null,
    order: unknown,
    onOrder: (order: number | null) => void,
    onLeave: () => void,
}) {
    const preview = useMembersAtOrder(revueGroupId, previewFrom)

    return <div className="flex flex-col gap-2">
        <NumberInput
            name={name}
            label={label}
            value={typeof order === 'number' ? order : ''}
            onChange={event => {
                onOrder(Number.isNaN(event.target.valueAsNumber) ? null : event.target.valueAsNumber)
                preview.follow(orderOf(event.target.value))
            }}
            onBlur={onLeave}
        />
        {preview.shown}
    </div>
}

/** Who the group's members in the revue would be at the order typed, read a moment after it is typed. */
function useMembersAtOrder(revueGroupId: number, previewFrom: number | null) {
    const [previewOrder, setPreviewOrder] = useState(previewFrom)
    const [preview, setPreview] = useState<Preview | null>(null)
    const follow = useDebounce(setPreviewOrder, 300)
    const { sessionLoading, run: readMembersAtOrder } = useAction(
        ClientCapabilities.under(revueGroupClientCapabilities, 'readMembersAtOrder')
    )
    const key = `${revueGroupId}-${previewOrder}`

    useEffect(() => {
        if (previewOrder === null || sessionLoading) return undefined
        let current = true
        void readMembersAtOrder({ params: { revueGroupId, order: previewOrder } }).then(result => {
            if (current) setPreview({ key, members: result.success ? result.data : null })
        })
        return () => {
            current = false
        }
    }, [key, revueGroupId, previewOrder, sessionLoading, readMembersAtOrder])

    return {
        follow,
        shown: previewOrder !== null
            && <MembersAtOrder order={previewOrder} preview={preview?.key === key ? preview : null} />,
    }
}

function MembersAtOrder({ order, preview }: { order: number, preview: Preview | null }) {
    if (!preview) return <p className="m-0 text-s text-base-content/80">Henter medlemmene i orden {order} …</p>
    if (!preview.members) return <p className="m-0 text-s text-error">Fant ikke medlemmene i orden {order}.</p>
    if (preview.members.length === 0) {
        return <p className="m-0 text-s text-base-content/80">Gruppen har ingen medlemmer i orden {order}.</p>
    }
    return <div className="flex flex-col gap-1 text-s">
        <span className="text-base-content/80">Medlemmene i revyen ved orden {order}:</span>
        <ul className="m-0 p-0 list-none flex flex-wrap gap-x-4 gap-y-1">
            {preview.members.map((member, index) => <li key={index}>
                {member.name}
                <span className="text-base-content/80"> · {member.title}</span>
            </li>)}
        </ul>
    </div>
}

function orderOf(value: string) {
    const order = Number(value)
    return value.trim() && Number.isInteger(order) ? order : null
}

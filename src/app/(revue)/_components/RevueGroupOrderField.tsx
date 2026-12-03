'use client'
import { Form } from '@/components/Form/Declared/Form'
import NumberInput from '@/components/UI/NumberInput'
import useAction from '@/hooks/useAction'
import { useDebounce } from '@/hooks/useDebounce'
import { revueGroupCapabilities } from '@/capabilities/revue/groups/capabilities'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ComponentProps } from 'react'

type PropTypes = {
    revueGroupId: number,
    defaultOrder: number,
    onOrderChange: (order: number | null) => void,
}

type Preview = { key: string, members: { name: string, title: string }[] | null }

/**
 * The order a revue group is put in a revue at, with who its members in the revue would be at that order,
 * so an order chosen wrong shows before it is saved.
 */
export default function RevueGroupOrderField({ revueGroupId, defaultOrder, onOrderChange }: PropTypes) {
    const preview = useMembersAtOrder(revueGroupId, defaultOrder)

    return <div className="flex flex-col gap-2">
        <NumberInput
            label="Orden"
            defaultValue={defaultOrder}
            onChange={event => {
                const order = orderOf(event.target.value)
                onOrderChange(order)
                preview.follow(order)
            }}
        />
        {preview.shown}
    </div>
}

/**
 * The same order as a field of a declared form. It starts at the group's own order when it is shown for a group,
 * so it is keyed by the group where the group can be picked.
 */
export const revueGroupOrderKind = Form.defineKind.controlled<RevueGroupOrderSpec>(undefined, RevueGroupOrderInput)

type RevueGroupOrderSpec = { writes: number | null, props: { revueGroupId: number, defaultOrder: number } }

function RevueGroupOrderInput(
    { label, field, revueGroupId, defaultOrder }:
        ComponentProps<Parameters<typeof Form.defineKind.controlled<RevueGroupOrderSpec>>[1]>
) {
    const preview = useMembersAtOrder(revueGroupId, defaultOrder)
    const shownFor = useRef<number | null>(null)
    useLayoutEffect(() => {
        if (shownFor.current === revueGroupId) return
        shownFor.current = revueGroupId
        field.setShown(defaultOrder)
    })

    return <div className="flex flex-col gap-2">
        <NumberInput
            name={field.name}
            label={label}
            value={typeof field.value === 'number' ? field.value : ''}
            onChange={event => {
                field.set(Number.isNaN(event.target.valueAsNumber) ? null : event.target.valueAsNumber)
                preview.follow(orderOf(event.target.value))
            }}
            onBlur={field.leave}
        />
        {preview.shown}
    </div>
}

/** Who the group's members in the revue would be at the order typed, read a moment after it is typed. */
function useMembersAtOrder(revueGroupId: number, defaultOrder: number) {
    const [previewOrder, setPreviewOrder] = useState<number | null>(defaultOrder)
    const [preview, setPreview] = useState<Preview | null>(null)
    const follow = useDebounce(setPreviewOrder, 300)
    const { sessionLoading, run: readMembersAtOrder } = useAction(revueGroupCapabilities.readMembersAtOrder, {})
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

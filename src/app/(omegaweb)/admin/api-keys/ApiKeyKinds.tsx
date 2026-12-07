'use client'
import { Form } from '@/components/Form/Declared/BoundForm'
import DisplayAllPermissions from '@/components/Permission/DisplayAllPermissions'
import Checkbox from '@/components/UI/Checkbox'
import { Permission } from '@/prisma-generated-pn/enums'

const NONE: Permission[] = []

/** The kinds of the forms of an API key beside every kind a form has: its permissions, each with a box beside it. */
export const apiKeyKinds = {
    ...Form.kinds,
    permissions: Form.defineKind.controlled<{ writes: Permission[], props: Record<never, never> }>(NONE, ({ field }) => {
        const held: unknown[] = Array.isArray(field.value) ? field.value : NONE
        const chosen = held.filter(isPermission)
        return <DisplayAllPermissions renderBesidePermission={permission => <Checkbox
            checked={chosen.includes(permission)}
            onChange={event => field.set(event.target.checked
                ? [...chosen, permission]
                : chosen.filter(value => value !== permission))}
            onBlur={field.leave}
        />} />
    }),
}

function isPermission(value: unknown): value is Permission {
    return typeof value === 'string' && Object.hasOwn(Permission, value)
}

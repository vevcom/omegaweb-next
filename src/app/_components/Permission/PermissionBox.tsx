'use client'
import { permissionConfig } from '@/services/permissions/constants'
import type { ReactNode } from 'react'
import type { Permission } from '@/prisma-generated-pn-types'

type PropTypes = {
    /** The field of a form whose data has a list of `permissions`. */
    Field: (props: {
        kind: 'choices',
        name: 'permissions',
        label: string,
        errorRoom: boolean,
        options: { value: Permission, label: ReactNode }[],
    }) => ReactNode
    permission: Permission
}

/** The box of one permission in a form that writes the whole list of them. */
export default function PermissionBox({ Field, permission }: PropTypes) {
    return <Field
        kind="choices"
        name="permissions"
        label={permission}
        errorRoom={false}
        options={[{ value: permission, label: <span className="sr-only">{permissionConfig[permission].name}</span> }]}
    />
}

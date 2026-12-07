'use client'

import { UpdateGroupPermissionSubmitter } from './GroupPermissionSubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'
import type { Permission } from '@/prisma-generated-pn-types'


export default function PermissionCheckbox({
    groupId,
    permission,
    value
}: {
    groupId: number,
    permission: Permission,
    value: boolean,
}) {
    return <Form.Form
        submitter={Form.bind(UpdateGroupPermissionSubmitter, { params: { groupId, permission } })}
        defaultValues={{ value }}
        autosave
        errorRoom={false}
    />
}

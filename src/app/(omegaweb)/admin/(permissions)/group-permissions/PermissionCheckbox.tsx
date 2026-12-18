'use client'

import { UpdateGroupPermissionField, UpdateGroupPermissionSubmitter } from './groupPermissionSubmitters'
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
    return <UpdateGroupPermissionSubmitter
        params={{ groupId, permission }}
        defaultValues={{ value }}
        autosave
        errorRoom={false}
    >
        <UpdateGroupPermissionField kind="boolean" name="value" label="" errorRoom={false} />
    </UpdateGroupPermissionSubmitter>
}

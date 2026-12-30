'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import DisplayAllPermissions from '@/components/Permission/DisplayAllPermissions'
import PermissionBox from '@/components/Permission/PermissionBox'
import Checkbox from '@/components/UI/Checkbox'
import { permissionCapabilities } from '@/capabilities/permissions/capabilities'
import { permissionLib } from '@/services/permissions/lib'
import type { Permission } from '@/prisma-generated-pn-types'

const allowedAsDefault = permissionLib.allowedAsDefault()

export const UpdateDefaultPermissionsSubmitter = Submitter.fromCapability(
    { capability: permissionCapabilities.updateDefaultPermissions },
    ({ Field }) => ({ defaultPermissions }: { defaultPermissions: Permission[] }) => (
        <DisplayAllPermissions renderBesidePermission={permission => (allowedAsDefault.includes(permission)
            ? <PermissionBox Field={Field} permission={permission} />
            : <Checkbox
                disabled
                defaultChecked={defaultPermissions.includes(permission)}
                title="Denne tilgangen kan ikke være en standardtilgang"
            />
        )} />
    ),
)

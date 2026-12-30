'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import DisplayAllPermissions from '@/components/Permission/DisplayAllPermissions'
import PermissionBox from '@/components/Permission/PermissionBox'
import { permissionCapabilities } from '@/capabilities/permissions/capabilities'
import type { Permission } from '@/prisma-generated-pn-types'

export const UpdatePermissionsOfGroupSubmitter = Submitter.fromCapability(
    { capability: permissionCapabilities.updatePermissionsOfGroup },
    ({ Field }) => ({ defaultPermissions }: { defaultPermissions: Permission[] }) => <>
        <DisplayAllPermissions
            renderBesidePermission={permission => <PermissionBox Field={Field} permission={permission} />}
            noteOfPermission={permission => (defaultPermissions.includes(permission)
                ? 'Alle har denne fra før, som standardtilgang.'
                : undefined
            )}
        />
        <Field kind="hidden" name="basedOnPermissions" label="Tilgangene siden ble åpnet med" />
    </>,
)

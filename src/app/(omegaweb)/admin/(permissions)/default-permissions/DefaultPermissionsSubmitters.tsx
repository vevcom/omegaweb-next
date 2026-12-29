'use client'
import { texts } from './texts'
import { usePickText } from '#pickText'
import { Submitter } from '@/components/Submitter/Submitter'
import DisplayAllPermissions from '@/components/Permission/DisplayAllPermissions'
import Checkbox from '@/components/UI/Checkbox'
import { permissionCapabilities } from '@/capabilities/permissions/capabilities'
import { permissionsAllowedAsDefault } from '@/services/permissions/constants'
import type { Permission } from '@/prisma-generated-pn-types'

const allowedAsDefault = permissionsAllowedAsDefault()

export const UpdateDefaultPermissionsSubmitter = Submitter.fromCapability(
    { capability: permissionCapabilities.updateDefaultPermissions },
    ({ Field }) => ({ defaultPermissions }: { defaultPermissions: Permission[] }) => (
        <DisplayAllPermissions renderBesidePermission={permission => (allowedAsDefault.includes(permission)
            ? <Field
                kind="choices"
                name="permissions"
                label={permission}
                errorRoom={false}
                options={[{ value: permission, label: null }]}
            />
            : <CannotBeDefaultCheckbox held={defaultPermissions.includes(permission)} />
        )} />
    ),
)

function CannotBeDefaultCheckbox({ held }: { held: boolean }) {
    return <Checkbox disabled defaultChecked={held} title={usePickText()(texts.cannotBeDefault)} />
}

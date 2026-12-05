'use client'
import { Form } from '@/components/Form/Declared/Form'
import { permissionCapabilities } from '@/capabilities/permissions/capabilities'

export const UpdateGroupPermissionSubmitter = Form.NewSubmitter(
    { capability: permissionCapabilities.updateGroupPermission, revertToDefaultsOnError: true },
    ({ Field }) => <Field kind="boolean" name="value" label="" errorRoom={false} />,
)

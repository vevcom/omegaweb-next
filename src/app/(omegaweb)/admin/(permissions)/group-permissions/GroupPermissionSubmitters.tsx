'use client'
import { Form } from '@/components/Form/Declared/BoundForm'
import { permissionCapabilities } from '@/capabilities/permissions/capabilities'

export const UpdateGroupPermissionSubmitter = Form.Submitter(
    { capability: permissionCapabilities.updateGroupPermission, revertToDefaultsOnError: true },
    ({ Field }) => <Field kind="boolean" name="value" label="" errorRoom={false} />,
)

'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { permissionCapabilities } from '@/capabilities/permissions/capabilities'

export const UpdateGroupPermissionSubmitter = Submitter.fromCapability(
    { capability: permissionCapabilities.updateGroupPermission, revertToDefaultsOnError: true },
    ({ Field }) => <Field kind="boolean" name="value" label="" errorRoom={false} />,
)

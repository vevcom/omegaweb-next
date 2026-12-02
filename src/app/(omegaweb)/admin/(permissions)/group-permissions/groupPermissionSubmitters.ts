'use client'
import { Form } from '@/components/Form/Declared/Form'
import { permissionCapabilities } from '@/capabilities/permissions/capabilities'

export const { Submitter: UpdateGroupPermissionSubmitter, Field: UpdateGroupPermissionField } = Form.Submitter({
    capability: permissionCapabilities.updateGroupPermission,
    revertToDefaultsOnError: true,
})

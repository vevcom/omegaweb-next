'use client'
import { Form } from '@/components/Form/Declared/Form'
import { permissionCapabilities } from '@/capabilities/permissions/capabilities'

export const { Submitter: UpdateDefaultPermissionsSubmitter, Field: UpdateDefaultPermissionsField } = Form.Submitter({
    capability: permissionCapabilities.updateDefaultPermissions,
})

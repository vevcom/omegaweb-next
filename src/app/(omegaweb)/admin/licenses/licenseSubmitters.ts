'use client'
import { Form } from '@/components/Form/Declared/Form'
import { licenseCapabilities } from '@/capabilities/licenses/capabilities'

export const { Submitter: CreateLicenseSubmitter, Field: CreateLicenseField } = Form.Submitter({
    capability: licenseCapabilities.create,
})

export const { Submitter: UpdateLicenseSubmitter, Field: UpdateLicenseField } = Form.Submitter({
    capability: licenseCapabilities.update,
})

export const { Submitter: DestroyLicenseSubmitter } = Form.Submitter({
    capability: licenseCapabilities.destroy,
})

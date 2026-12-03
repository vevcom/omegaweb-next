'use client'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { Form } from '@/components/Form/Declared/Form'

export const {
    Submitter: UpdateThemeSubmitter,
    Field: UpdateThemeField,
} = Form.Submitter({ capability: userCapabilities.updateTheme })

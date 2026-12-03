'use client'
import { Form } from '@/components/Form/Declared/Form'
import { dotCapabilities } from '@/capabilities/dots/capabilities'

export const {
    Submitter: CreateDotSubmitter,
    Field: CreateDotField,
    Editable: CreateDotEditable,
    Allowed: CreateDotAllowed,
} = Form.Submitter({
    capability: dotCapabilities.create,
})

export const {
    Submitter: UpdateDotSubmitter,
    Field: UpdateDotField,
    Editable: UpdateDotEditable,
    Allowed: UpdateDotAllowed,
} = Form.Submitter({
    capability: dotCapabilities.update,
})

export const { Submitter: DestroyDotSubmitter } = Form.Submitter({
    capability: dotCapabilities.destroy,
})

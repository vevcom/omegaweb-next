'use client'
import { Form } from '@/components/Form/Declared/Form'
import { flairCapabilities } from '@/capabilities/flairs/capabilities'
import type { AppHref } from '@/lib/sites/href'

export const {
    Submitter: CreateFlairSubmitter,
    Field: CreateFlairField,
    Allowed: CreateFlairAllowed,
} = Form.Submitter({
    capability: flairCapabilities.create,
})

export const { Submitter: UpdateFlairSubmitter, Field: UpdateFlairField } = Form.Submitter({
    capability: flairCapabilities.update,
})

export const {
    Submitter: UpdateFlairImageSubmitter,
    Field: UpdateFlairImageField,
    Allowed: UpdateFlairImageAllowed,
} = Form.Submitter({
    capability: flairCapabilities.updateImage,
})

export const { Submitter: ReorderFlairsSubmitter, Field: ReorderFlairsField } = Form.Submitter({
    capability: flairCapabilities.reorder,
    revertToDefaultsOnError: true,
})

export const { Submitter: DestroyFlairSubmitter } = Form.Submitter({
    capability: flairCapabilities.destroy,
    navigateOnSuccess: (saved, flairsHref: AppHref) => flairsHref,
})

export const { Submitter: AssignFlairSubmitter } = Form.Submitter({
    capability: flairCapabilities.assignToUser,
})

export const { Submitter: UnAssignFlairSubmitter } = Form.Submitter({
    capability: flairCapabilities.unAssignToUser,
})

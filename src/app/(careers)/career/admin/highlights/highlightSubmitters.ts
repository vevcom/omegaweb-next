'use client'
import { Form } from '@/components/Form/Declared/Form'
import { careerFrontpageHighlightCapabilities } from '@/capabilities/careers/frontpage/highlights/capabilities'

export const { Submitter: CreateHighlightSubmitter, Field: CreateHighlightField } = Form.Submitter({
    capability: careerFrontpageHighlightCapabilities.create,
})

export const { Submitter: UpdateHighlightSubmitter, Field: UpdateHighlightField } = Form.Submitter({
    capability: careerFrontpageHighlightCapabilities.update,
})

export const { Submitter: DestroyHighlightSubmitter } = Form.Submitter({
    capability: careerFrontpageHighlightCapabilities.destroy,
})

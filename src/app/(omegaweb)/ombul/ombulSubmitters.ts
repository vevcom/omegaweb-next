'use client'
import { Form } from '@/components/Form/Declared/Form'
import { ParagraphSubSubmitter } from '@/components/Cms/CmsParagraph/DeclaredParagraphEditor'
import { ombulCapabilities } from '@/capabilities/ombul/capabilities'
import { formatVevenUri } from '@/lib/urlEncoding'
import { appHref } from '@/lib/sites/href'
import type { AppHref } from '@/lib/sites/href'

export const {
    Submitter: CreateOmbulSubmitter,
    Field: CreateOmbulField,
    Values: CreateOmbulValues,
    Allowed: CreateOmbulAllowed,
} = Form.Submitter({
    capability: ombulCapabilities.create,
    navigateOnSuccess: (saved, ombulsHref: AppHref, ombul) => ombulHref(ombulsHref, ombul),
})

export const {
    Submitter: UpdateOmbulSubmitter,
    Field: UpdateOmbulField,
    Values: UpdateOmbulValues,
    Editable: UpdateOmbulEditable,
} = Form.Submitter({
    capability: ombulCapabilities.update,
    navigateOnSuccess: (saved, ombulsHref: AppHref, ombul) => ombulHref(ombulsHref, ombul),
})

export const { Submitter: UpdateOmbulFileSubmitter, Field: UpdateOmbulFileField } = Form.Submitter({
    capability: ombulCapabilities.updateFile,
    navigateOnSuccess: (saved, ombulsHref: AppHref, ombul) => ombulHref(ombulsHref, ombul),
})

export const { Submitter: UpdateOmbulCoverImageSubmitter, Field: UpdateOmbulCoverImageField } = Form.Submitter({
    capability: ombulCapabilities.updateCoverImage,
})

export const { Submitter: DestroyOmbulSubmitter } = Form.Submitter({
    capability: ombulCapabilities.destroy,
    navigateOnSuccess: (saved, ombulsHref: AppHref) => ombulsHref,
})

export const OmbulParagraphSubmitter = ParagraphSubSubmitter.implement(ombulCapabilities.updateParagraphContent)

function ombulHref(ombulsHref: AppHref, ombul: { year: number, name: string, id: number }) {
    return appHref(`${ombulsHref}/${ombul.year}/${formatVevenUri(ombul.name, ombul.id)}`)
}

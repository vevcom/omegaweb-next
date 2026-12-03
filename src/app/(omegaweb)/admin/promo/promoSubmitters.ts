'use client'
import { Form } from '@/components/Form/Declared/Form'
import { promoCapabilities } from '@/capabilities/promo/capabilities'
import type { AppHref } from '@/lib/sites/href'

export const {
    Submitter: CreatePromoSubmitter,
    Field: CreatePromoField,
    Allowed: CreatePromoAllowed,
} = Form.Submitter({
    capability: promoCapabilities.create,
})

export const { Submitter: UpdatePromoSubmitter, Field: UpdatePromoField } = Form.Submitter({
    capability: promoCapabilities.update,
})

export const {
    Submitter: UpdatePromoImageSubmitter,
    Field: UpdatePromoImageField,
    Allowed: UpdatePromoImageAllowed,
} = Form.Submitter({
    capability: promoCapabilities.updateImage,
})

export const { Submitter: DestroyPromoSubmitter } = Form.Submitter({
    capability: promoCapabilities.destroy,
    navigateOnSuccess: (saved, promosHref: AppHref) => promosHref,
})

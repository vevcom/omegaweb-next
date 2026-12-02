import { promoAuth } from './auth'
import { dateOrderMessage, dateOrderRefiner, promoDataFieldSchemas, promoParamsFieldSchemas } from './schemas'
import { specialCollectionContract } from '@/services/images/subservice/special/contract'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'

const promo = promoDataFieldSchemas.pick({
    title: true,
    text: true,
    link: true,
    startDate: true,
    endDate: true,
})

const image = promoDataFieldSchemas.pick({
    imageName: true,
    imageAlt: true,
    imageFile: true,
    imageLicenseId: true,
    imageCredit: true,
})

const promoId = promoParamsFieldSchemas.pick({
    promoId: true,
})

export const promoContract = defineContract('promo', {
    create: {
        data: promo.merge(image).refine(dateOrderRefiner, dateOrderMessage),
        authorizer: Require.permission('FRONTPAGE_ADMIN'),
    },
    update: {
        params: promoId,
        data: promo.refine(dateOrderRefiner, dateOrderMessage),
        authorizer: Require.permission('FRONTPAGE_ADMIN'),
    },
    updateImage: {
        params: promoId,
        data: image,
        authorizer: Require.permission('FRONTPAGE_ADMIN'),
    },
    read: {
        params: promoId,
        authorizer: Require.permission('FRONTPAGE_ADMIN'),
    },
    readAll: {
        authorizer: Require.permission('FRONTPAGE_ADMIN'),
    },
    readActive: {
        authorizer: Require.nothing(),
    },
    destroy: {
        params: promoId,
        authorizer: Require.permission('FRONTPAGE_ADMIN'),
    },
    imageCollection: specialCollectionContract.implement({ authorizers: promoAuth.imageCollection }),
})

import { flairAuth } from './auth'
import { flairDataFieldSchemas, flairParamsFieldSchemas } from './schemas'
import { specialCollectionContract } from '@/services/images/subservice/special/contract'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'

const flair = flairDataFieldSchemas.pick({
    name: true,
    color: true,
})

const image = flairDataFieldSchemas.pick({
    imageName: true,
    imageAlt: true,
    imageFile: true,
    imageLicenseId: true,
    imageCredit: true,
})

const flairId = flairParamsFieldSchemas.pick({
    flairId: true,
})

const flairAndUser = flairParamsFieldSchemas.pick({
    flairId: true,
    userId: true,
})

export const flairContract = defineContract('flairs', {
    create: {
        data: flair.merge(image),
        authorizer: Require.permission('FLAIR_ADMIN'),
    },
    update: {
        params: flairId,
        data: flair.partial(),
        authorizer: Require.permission('FLAIR_ADMIN'),
    },
    updateImage: {
        params: flairId,
        data: image,
        authorizer: Require.permission('FLAIR_ADMIN'),
    },
    read: {
        params: flairId,
        authorizer: Require.nothing(),
    },
    readAll: {
        authorizer: Require.nothing(),
    },
    readUserFlairs: {
        params: flairParamsFieldSchemas.pick({
            userId: true,
        }),
        authorizer: Require.permission('USERS_USE').or().userId(),
    },
    assignToUser: {
        params: flairAndUser,
        authorizer: Require.permission('FLAIR_ADMIN'),
    },
    unAssignToUser: {
        params: flairAndUser,
        authorizer: Require.permission('FLAIR_ADMIN'),
    },
    destroy: {
        params: flairId,
        authorizer: Require.permission('FLAIR_ADMIN'),
    },
    increaseRank: {
        params: flairId,
        authorizer: Require.permission('FLAIR_ADMIN'),
    },
    decreaseRank: {
        params: flairId,
        authorizer: Require.permission('FLAIR_ADMIN'),
    },
    imageCollection: specialCollectionContract.implement({ authorizers: flairAuth.imageCollection }),
})

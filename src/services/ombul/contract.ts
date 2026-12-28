import { newOmbulChannelAccess, ombulAuth } from './auth'
import { ombulDataFieldSchemas, ombulParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { cmsParagraphContract } from '@/services/cms/paragraphs/contract'
import { specialCollectionContract } from '@/services/images/subservice/special/contract'
import { readsSpecialChannel } from '@/services/notifications/channels/specialAccess'
import { notificationChannelContract } from '@/services/notifications/channels/subservice/contract'
import { defineContract } from '@/services/serviceContract'

const ombul = ombulDataFieldSchemas.pick({
    year: true,
    issueNumber: true,
    name: true,
    description: true,
})

const coverImage = ombulDataFieldSchemas.pick({
    imageName: true,
    imageAlt: true,
    imageFile: true,
    imageLicenseId: true,
    imageCredit: true,
})

const ombulId = ombulParamsFieldSchemas.pick({
    id: true,
})

const ombulImplementationId = ombulParamsFieldSchemas.pick({
    ombulId: true,
})

export const ombulContract = defineContract('ombul', {
    newOmbulNotificationChannel: notificationChannelContract.readSpecial.implement({
        authorizer: readsSpecialChannel(newOmbulChannelAccess),
    }),
    read: {
        params: ombulId,
        authorizer: Require.permission('OMBUL_USE'),
    },
    readAll: {
        authorizer: Require.permission('OMBUL_USE'),
    },
    readLatest: {
        authorizer: Require.permission('OMBUL_USE'),
    },
    create: {
        data: ombul.merge(ombulDataFieldSchemas.pick({
            ombulFile: true,
            ombulCoverImage: true,
        })),
        authorizer: Require.permission('OMBUL_ADMIN'),
    },
    update: {
        params: ombulId,
        // A number left out is no change, and none is refused, since an ombul always has one.
        data: ombul.partial().extend({
            issueNumber: ombulDataFieldSchemas.shape.issueNumber.refine(
                (issueNumber): issueNumber is number | undefined => issueNumber !== null,
                'Nummer må fylles ut',
            ),
        }),
        authorizer: Require.permission('OMBUL_ADMIN'),
    },
    updateFile: {
        params: ombulId,
        data: ombulDataFieldSchemas.pick({
            ombulFile: true,
        }),
        authorizer: Require.permission('OMBUL_ADMIN'),
    },
    updateCoverImage: {
        params: ombulImplementationId,
        data: coverImage,
        authorizer: Require.permission('OMBUL_ADMIN'),
    },
    destroy: {
        params: ombulId,
        authorizer: Require.permission('OMBUL_ADMIN'),
    },
    updateParagraphContent: cmsParagraphContract.updateContent.implement({
        implementationParams: ombulImplementationId,
        authorizer: Require.permission('OMBUL_ADMIN'),
    }),
    imageCollection: specialCollectionContract.implement({ authorizers: ombulAuth.imageCollection }),
})

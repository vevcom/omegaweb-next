import { committeeParticipationParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { cmsLinkContract } from '@/services/cms/links/contract'
import { cmsParagraphContract } from '@/services/cms/paragraphs/contract'
import { defineContract } from '@/services/serviceContract'

const groupAdminOrApplicationAdmin = Require.permission('APPLICATION_ADMIN').or().groupAdmin()

const participation = committeeParticipationParamsFieldSchemas.pick({
    participationId: true,
})

export const committeeParticipationContract = defineContract('committeeParticipation', {
    read: {
        params: committeeParticipationParamsFieldSchemas,
        authorizer: groupAdminOrApplicationAdmin,
    },
    readAll: {
        params: committeeParticipationParamsFieldSchemas.pick({
            committeeId: true,
        }),
        authorizer: groupAdminOrApplicationAdmin,
    },
    updateParagraphContent: cmsParagraphContract.updateContent.implement({
        implementationParams: participation,
        authorizer: groupAdminOrApplicationAdmin,
    }),
    updateVideoLink: cmsLinkContract.update.implement({
        implementationParams: participation,
        authorizer: groupAdminOrApplicationAdmin,
    }),
})

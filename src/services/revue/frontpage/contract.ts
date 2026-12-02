import { revueFrontpageAuth } from './auth'
import { articleContract } from '@/services/cms/articles/contract'
import { cmsImageAuth } from '@/services/cms/images/auth'
import { defineContract } from '@/services/serviceContract'

const { read, update } = revueFrontpageAuth.mainRevueInfo
const updateImage = cmsImageAuth.updateRule(update)

export const revueFrontpageContract = defineContract('revueFrontpage', {
    mainRevueInfo: {
        read: { authorizer: read },
        article: articleContract.implement({ authorizers: {
            update,
            addSection: update,
            reorderSections: update,
            coverImage: updateImage,
            sections: {
                update,
                addPart: update,
                removePart: update,
                cmsParagraph: update,
                cmsImage: updateImage,
                cmsLink: update,
            },
        } }),
    },
})

import { jobAdDataFieldSchemas, jobAdParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { readPageInputSchemaObject } from '@/lib/paging/schema'
import { articleContract } from '@/services/cms/articles/contract'
import { articleSectionContract } from '@/services/cms/articleSections/contract'
import { cmsImageAuth } from '@/services/cms/images/auth'
import { notificationChannelContract } from '@/services/notifications/channels/subservice/contract'
import { categorySearchContract } from '@/services/search/contract'
import { defineContract } from '@/services/serviceContract'

const useOrCompanyMember = Require.permission('JOBAD_USE').or().companyMember()
const updateArticle = Require.permission('JOBAD_ADMIN')
const updateArticleImage = cmsImageAuth.updateRule(updateArticle)

const id = jobAdParamsFieldSchemas.pick({ id: true })
const jobAdId = jobAdParamsFieldSchemas.pick({ jobAdId: true })

export const jobAdContract = defineContract('careersJobAds', {
    create: {
        data: jobAdDataFieldSchemas.pick({
            companyId: true,
            articleName: true,
            description: true,
            type: true,
            applicationDeadline: true,
            location: true,
            rollingDueDate: true,
        }),
        authorizer: Require.permission('JOBAD_ADMIN'),
    },
    read: {
        params: id,
        authorizer: useOrCompanyMember,
    },
    readOfCompany: {
        params: jobAdParamsFieldSchemas.pick({ companyId: true }),
        authorizer: useOrCompanyMember,
    },
    readActive: {
        authorizer: Require.permission('JOBAD_USE'),
    },
    readInactivePage: {
        params: readPageInputSchemaObject(id, jobAdParamsFieldSchemas.pick({ name: true, type: true })),
        authorizer: Require.permission('JOBAD_USE'),
    },
    update: {
        params: id,
        data: jobAdDataFieldSchemas.partial().pick({
            companyId: true,
            description: true,
            type: true,
            applicationDeadline: true,
            active: true,
            location: true,
            rollingDueDate: true,
        }),
        authorizer: Require.permission('JOBAD_ADMIN'),
    },
    destroy: {
        params: id,
        authorizer: Require.permission('JOBAD_ADMIN'),
    },
    article: articleContract.implement({
        implementationParams: jobAdId,
        authorizers: {
            update: updateArticle,
            addSection: updateArticle,
            reorderSections: updateArticle,
            coverImage: updateArticleImage,
        },
    }),
    articleSections: articleSectionContract.implement({
        implementationParams: jobAdId,
        authorizers: {
            update: updateArticle,
            addPart: updateArticle,
            removePart: updateArticle,
            cmsParagraph: updateArticle,
            cmsImage: updateArticleImage,
            cmsLink: updateArticle,
        },
    }),
    newJobAdNotificationChannel: notificationChannelContract.readSpecial.implement({ authorizer: Require.user() }),
    search: categorySearchContract.search.implement({ authorizer: Require.permission('JOBAD_USE') }),
})

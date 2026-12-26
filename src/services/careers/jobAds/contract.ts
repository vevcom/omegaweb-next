import { newJobAdChannelAccess } from './auth'
import { jobAdDataFieldSchemas, jobAdParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { readPageInputSchemaObject } from '@/lib/paging/schema'
import { articleContract } from '@/services/cms/articles/contract'
import { articleAuthorizers } from '@/services/cms/articles/auth'
import { cmsLinkContract, cmsLinkFollowContract } from '@/services/cms/links/contract'
import { readsSpecialChannel } from '@/services/notifications/channels/specialAccess'
import { notificationChannelContract } from '@/services/notifications/channels/subservice/contract'
import { categorySearchContract } from '@/services/search/contract'
import { defineContract } from '@/services/serviceContract'

const useOrCompanyMember = Require.permission('JOBAD_USE').or().companyMember()
const updateArticle = Require.permission('JOBAD_ADMIN')
const deadlineOfDateKind = {
    message: 'Søknadsfrist må fylles ut når fristen er en dato',
    path: ['applicationDeadline'],
}
const id = jobAdParamsFieldSchemas.pick({ id: true })
const countedId = jobAdParamsFieldSchemas.pick({ countedId: true })
const jobAdId = jobAdParamsFieldSchemas.pick({ jobAdId: true })

export const jobAdContract = defineContract('careersJobAds', {
    create: {
        data: jobAdDataFieldSchemas.pick({
            companyId: true,
            articleName: true,
            description: true,
            type: true,
            deadlineKind: true,
            applicationDeadline: true,
            lastActiveDay: true,
            location: true,
        }).refine(data => data.deadlineKind !== 'DATE' || data.applicationDeadline, deadlineOfDateKind),
        authorizer: Require.permission('JOBAD_ADMIN'),
    },
    read: {
        params: id,
        authorizer: useOrCompanyMember,
    },
    /** The one thing about an ad that only those who may edit it are shown. */
    readLastActiveDay: {
        params: id,
        authorizer: Require.permission('JOBAD_ADMIN'),
    },
    readOfCompany: {
        params: jobAdParamsFieldSchemas.pick({ companyId: true }),
        authorizer: useOrCompanyMember,
    },
    readActive: {
        authorizer: Require.permission('JOBAD_USE'),
    },
    /** The active ads as the sitemap of the career site lists them. */
    readActiveForSitemap: {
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
            deadlineKind: true,
            applicationDeadline: true,
            lastActiveDay: true,
            archived: true,
            location: true,
        }).refine(
            data => data.deadlineKind || !(data.applicationDeadline ?? data.lastActiveDay),
            { message: 'Velg hva slags frist annonsen har', path: ['deadlineKind'] },
        ).refine(data => data.deadlineKind !== 'DATE' || data.applicationDeadline, deadlineOfDateKind),
        authorizer: Require.permission('JOBAD_ADMIN'),
    },
    updateApplyLink: cmsLinkContract.update.implement({
        implementationParams: jobAdId,
        authorizer: Require.permission('JOBAD_ADMIN'),
    }),
    destroy: {
        params: id,
        authorizer: Require.permission('JOBAD_ADMIN'),
    },
    /** The cards shown in a list. Whoever may read a list, or an ad, may be counted there. */
    countShown: {
        params: jobAdParamsFieldSchemas.pick({ countedIds: true }),
        authorizer: Require.permission('JOBAD_USE'),
    },
    countOpened: {
        params: countedId,
        authorizer: useOrCompanyMember,
    },
    followApplyLink: cmsLinkFollowContract.follow.implement({
        implementationParams: jobAdId,
        authorizer: useOrCompanyMember,
    }),
    readStatistics: {
        params: jobAdParamsFieldSchemas.pick({ ids: true }),
        authorizer: Require.permission('JOBAD_ADMIN'),
    },
    article: articleContract.implement({
        implementationParams: jobAdId,
        authorizers: articleAuthorizers(updateArticle),
    }),
    newJobAdNotificationChannel: notificationChannelContract.readSpecial.implement({
        authorizer: readsSpecialChannel(newJobAdChannelAccess),
    }),
    search: categorySearchContract.search.implement({ authorizer: Require.permission('JOBAD_USE') }),
})

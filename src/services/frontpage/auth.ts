import { Require } from '@/auth/authorizer/Require'
import { cmsImageAuth } from '@/services/cms/images/auth'

export const frontpageAuth = {
    cmsParagraphs: {
        read: Require.nothing(),
        updateContent: Require.permission('FRONTPAGE_ADMIN'),
    },
    cmsImages: {
        read: Require.nothing(),
        update: cmsImageAuth.updateRule(Require.permission('FRONTPAGE_ADMIN')),
    },
    cmsLinks: {
        read: Require.nothing(),
        update: Require.permission('FRONTPAGE_ADMIN'),
    },
} as const

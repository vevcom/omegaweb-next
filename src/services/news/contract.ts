import { newsAuth, visibleNews } from './auth'
import { newsParamsFieldSchemas, newsSchemas } from './schemas'
import { readPageInputSchemaObject } from '@/lib/paging/schema'
import { doubleLevelVisibilityContract } from '@/services/visibility/contract'
import { Require } from '@/auth/authorizer/Require'
import { notificationChannelContract } from '@/services/notifications/channels/subservice/contract'
import { categorySearchContract } from '@/services/search/contract'
import { defineContract } from '@/services/serviceContract'
import { z } from 'zod'

export const newsContract = defineContract('news', {
    visibility: doubleLevelVisibilityContract.implement({
        implementationParams: newsSchemas.params.visibility,
        authorizers: {
            readDoubleLevelMatrix: newsAuth.readDoubleLevelMatrix,
            updateRegularLevel: newsAuth.updateRegularLevel,
            updateAdminLevel: newsAuth.updateAdminLevel,
        },
    }),
    newNewsArticleNotificationChannel: notificationChannelContract.readSpecial.implement({ authorizer: Require.user() }),
    readOldPage: {
        params: readPageInputSchemaObject(newsParamsFieldSchemas.pick({ id: true }), z.undefined()),
        authorizer: visibleNews,
    },
    search: categorySearchContract.search.implement({ authorizer: visibleNews }),
})

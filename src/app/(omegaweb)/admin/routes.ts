import { Admission } from '@/prisma-generated-pn-types'
import { by } from '@/lib/routes/by'
import { dynamicPage, page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'
import { oneOf } from '@/lib/routes/segments'
import { QueryParams } from '@/lib/queryParams/queryParams'
import type {
    ApiKey,
    Booking,
    CabinProduct,
    ChatSpace,
    Flair,
    Group,
    LedgerAccount,
    ManualGroup,
    NotificationChannel,
    Promo,
    StudyProgramme,
} from '@/prisma-generated-pn-types'

export const adminRoutes = routes({ site: 'OMEGAWEB', mount: '/admin' }, {
    frontpage: page('/'),
    defaultPermissions: page('default-permissions'),
    groupPermissions: page('group-permissions'),
    accounts: page('accounts', {
        account: dynamicPage('[accountId]', by<LedgerAccount>().id('id'), { transactions: page('transactions') }),
    }),
    admissions: page('admission', {
        admission: dynamicPage('[admission]', oneOf('admission', Object.values(Admission))),
    }),
    apiKeys: page('api-keys', { apiKey: dynamicPage('[name]', by<ApiKey>().name('name')) }),
    cabinBookings: page('cabin-booking', { booking: dynamicPage('[booking]', by<Booking>().id('id')) }),
    cabinPeriods: page('cabin-periods'),
    cabinProducts: page('cabin-product', { product: dynamicPage('[product]', by<CabinProduct>().id('id')) }),
    chatSpaces: page('chat-spaces', { space: dynamicPage('[spaceId]', by<ChatSpace>().id('id')) }),
    classes: page('classes'),
    committees: page('committees'),
    components: page('components'),
    dots: page('dots', {}, { query: { userId: QueryParams.userId, onlyActive: QueryParams.onlyActive } }),
    dotsFreezePeriods: page('dots-freeze-periods'),
    flairs: page('flairs', { flair: dynamicPage('[id]', by<Flair>().id('id')) }),
    interestGroups: page('interest-groups'),
    ledgerReview: page('ledger-review'),
    licenses: page('licenses'),
    lockers: page('lockers'),
    manualGroups: page('manual-groups', { manualGroup: dynamicPage('[id]', by<ManualGroup>().id('id')) }),
    notificationChannels: page('notification-channels', {
        channel: dynamicPage('[currentId]', by<NotificationChannel>().id('id')),
    }),
    oidc: page('oidc'),
    omegaMembershipGroups: page('omega-membership-groups'),
    omegaId: page('omegaid'),
    permissionsOfGroups: page('permissions-of-groups', { group: dynamicPage('[groupId]', by<Group>().id('id')) }),
    promos: page('promo', { promo: dynamicPage('[id]', by<Promo>().id('id')) }),
    sendNotification: page('send-notification'),
    stateOfOmega: page('state-of-omega'),
    studyProgrammes: page('study-programmes', { studyProgramme: dynamicPage('[id]', by<StudyProgramme>().id('id')) }),
    users: page('users', { archived: page('archived') }),
})

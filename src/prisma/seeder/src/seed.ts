import { seedDevUsers } from './development/seedDevUsers'
import { seedDevPermissions } from './development/seedDevPermissions'
import { seedDevImages } from './development/seedDevImages'
import { seedDevNews } from './development/seedDevNews'
import { seedDevLockers } from './development/seedDevLockers'
import { seedDevOmegaquotes } from './development/seedDevOmegaquotes'
import { seedOrders } from './standardContent/seedOrders'
import { seedNotificationChannels } from './standardContent/seedNotificationChannels'
import { seedDevGroups } from './development/seedDevGroups'
import { seedDevCabinLedgerAccount } from './development/seedDevCabinLedgerAccount'
import { seedClasses } from './standardContent/seedClasses'
import { seedMail } from './standardContent/seedMail'
import { seedStudyProgrammes } from './standardContent/seedStudyProgrammes'
import { seedOmegaMembershipGroups } from './standardContent/seedOmegaMembershipGroups'
import { seedDevCompanies } from './development/seedDevCompanies'
import { seedDevCompanyUsers } from './development/seedDevCompanyUsers'
import { seedShop } from './standardContent/seedShop'
import { seedDevShop } from './development/seedDevShop'
import { seedDevJobAds } from './development/seedDevJobAds'
import { seedDevEvents } from './development/seedDevEvents'
import { seedCabin } from './standardContent/seedCabin'
import { seedDevApplicationsAndPeriods } from './development/seedDevApplicationsAndPeriods'
import { seedImages } from './standardContent/seedImages'
import { seedSpecialCms } from './standardContent/seedSpecialCms'
import { seedSpecialSocialIcons } from './standardContent/seedSpecialSocialIcons'
import { seedFlairs } from './standardContent/seedFlairs'
import { seedNews } from './standardContent/seedNews'
import { seedCompanies } from './standardContent/seedCompanies'
import { seedInterestGroups } from './standardContent/seedInterestGroups'
import { seedDevBulshit } from './development/seedDevBulshit'
import { seedDevArticleCategories } from './development/seedDevArticleCategories'
import { seedDevCareersTeam } from './development/seedDevCareersTeam'
import { seedDevRevues } from './development/seedDevRevues'
import { createTimedStep } from './timedStep'

/**
 * Upserts the standard data every environment needs, and seeds the development data on top when
 * asked.
 */
export default async function seed({ devData, logging = true }: { devData: boolean, logging?: boolean }) {
    const { step, finish } = createTimedStep(logging)

    await step('Upserting standard data', async () => {
        await step('Upserting standard orders', () => seedOrders())
        await step('Upserting standard images', () => seedImages())
        await step('Upserting standard special CMS', () => seedSpecialCms())
        await step('Upserting standard special social icons', () => seedSpecialSocialIcons())
        await step('Upserting standard news', () => seedNews())
        await step('Upserting standard companies', () => seedCompanies())
        await step('Upserting standard mail', () => seedMail())
        await step('Upserting standard notification channels', () => seedNotificationChannels())
        await step('Upserting standard study programmes', () => seedStudyProgrammes())
        await step('Upserting standard omega membership groups', () => seedOmegaMembershipGroups())
        await step('Upserting standard classes', () => seedClasses())
        await step('Upserting standard cabins', () => seedCabin())
        await step('Upserting standard shops', () => seedShop())
        await step('Upserting standard flairs', () => seedFlairs())
        await step('Upserting standard interest groups', () => seedInterestGroups())
    })

    if (!devData) {
        finish()
        return
    }

    await step('Seeding development data', async () => {
        await step('Seeding development images', () => seedDevImages())
        await step('Seeding development groups', () => seedDevGroups())
        await step('Seeding development cabin ledger account', () => seedDevCabinLedgerAccount())
        await step('Seeding development users', () => seedDevUsers())
        await step('Seeding development permissions', () => seedDevPermissions())
        await step('Seeding development omega quotes', () => seedDevOmegaquotes())
        await step('Seeding development news', () => seedDevNews())
        await step('Seeding development article categories', () => seedDevArticleCategories())
        await step('Seeding development lockers', () => seedDevLockers())
        await step('Seeding development companies', () => seedDevCompanies())
        await step('Seeding development company users', () => seedDevCompanyUsers())
        await step('Seeding development job ads', () => seedDevJobAds())
        await step('Seeding development careers team', () => seedDevCareersTeam())
        await step('Seeding development revues', () => seedDevRevues())
        await step('Seeding development shops', () => seedDevShop())
        await step('Seeding development events', () => seedDevEvents())
        await step('Seeding development applications and periods', () => seedDevApplicationsAndPeriods())
        await step('Seeding development bulshit', () => seedDevBulshit())
    })

    finish()
}

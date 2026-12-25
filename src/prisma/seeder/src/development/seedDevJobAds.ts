import { devCompanyName } from './seedDevCompanies'
import { seedCompaniesConfig } from '@/seeder/src/standardContent/seedCompanies'
import { jobAdOperations } from '@/services/careers/jobAds/operations'
import { defineSeedOperation } from '@/seeder/src/defineSeedOperation'
import { upsert } from '@/seeder/src/upsert'
import type { PrismaClient } from '@/prisma-generated-pn-client'
import type { JobAdDeadlineKind, JobType } from '@/prisma-generated-pn-types'

const DAY = 24 * 60 * 60 * 1000

type DevJobAd = {
    type: JobType,
    deadlineKind: JobAdDeadlineKind,
    applicationDeadline?: Date,
    lastActiveDay?: Date,
    archived?: boolean,
    /** An ad without one is posted by a company with a logo, which its card shows in its place. */
    withImage?: boolean,
    articleName: string,
    description: string,
}

/**
 * Upserts the dev job ads, posted by the first dev company, but for one without an image. A job ad has no unique key of its
 * own, so an existing one is recognised by its article name and left untouched.
 */
export const seedDevJobAds = defineSeedOperation(async (prisma: PrismaClient) => {
    const inOneDay = new Date(Date.now() + DAY)
    const inTwoWeeks = new Date(Date.now() + 14 * DAY)
    const aWeekAgo = new Date(Date.now() - 7 * DAY)

    const image = await prisma.image.findUniqueOrThrow({
        where: {
            standardImage: 'FAIR',
        }
    })

    const jobAdData: DevJobAd[] = [
        {
            type: 'FULL_TIME',
            deadlineKind: 'DATE',
            applicationDeadline: inOneDay,
            articleName: 'Vever',
            description: 'VevCom søker nye vevere for å febrilsk kode ferdig Omegaweb Next',
        },
        {
            type: 'PART_TIME',
            deadlineKind: 'DATE',
            applicationDeadline: inOneDay,
            articleName: 'Medlem i Hovedstyret',
            description: 'Er du flink til å gå? Da er du perfekt for rollen i HS',
        },
        {
            type: 'INTERNSHIP',
            deadlineKind: 'DATE',
            applicationDeadline: inOneDay,
            articleName: 'Locmeister',
            description: 'Elsker du lokomotiv? Da er Locmeiser din drømmesommerjobb!',
        },
        {
            type: 'CONTRACT',
            deadlineKind: 'DATE',
            applicationDeadline: inOneDay,
            articleName: 'Konsulent',
            description: 'Elsker du penger? Da er dette drømmejobben for deg, her tjener du massevis av penger.',
        },
        {
            type: 'OTHER',
            deadlineKind: 'DATE',
            applicationDeadline: inOneDay,
            articleName: 'Spåmann',
            description: 'Føler du at du kan se inn i fremtiden? Da vet du allerede om du får jobben eller ikke.',
        },
        {
            type: 'SUMMER_JOB',
            deadlineKind: 'AS_SOON_AS_POSSIBLE',
            lastActiveDay: inTwoWeeks,
            articleName: 'Sommervikar i kiosken',
            description: 'Kiosken trenger noen som kan selge is hele sommeren, og det haster litt.',
        },
        {
            type: 'PART_TIME',
            deadlineKind: 'ROLLING',
            withImage: false,
            articleName: 'Kakebaker',
            description: 'Vi trenger alltid flere kakebakere. Send en søknad når det passer deg.',
        },
        {
            type: 'FULL_TIME',
            deadlineKind: 'DATE',
            applicationDeadline: aWeekAgo,
            articleName: 'Fyrvokter',
            description: 'Søknadsfristen på denne gikk ut for en uke siden.',
        },
        {
            type: 'FULL_TIME',
            deadlineKind: 'DATE',
            applicationDeadline: inTwoWeeks,
            archived: true,
            articleName: 'Heisfører',
            description: 'Denne ble arkivert før søknadsfristen, siden stillingen ble besatt.',
        },
    ]

    const company = await prisma.company.findUniqueOrThrow({
        where: { name: devCompanyName(0) },
    })
    const [{ name: nameOfCompanyWithLogo }] = seedCompaniesConfig
    const companyWithLogo = await prisma.company.findUniqueOrThrow({
        where: { name: nameOfCompanyWithLogo },
    })

    await Promise.all(jobAdData.map(({ archived = false, withImage = true, ...jobAd }) => upsert({
        checkExistence: () => prisma.jobAd.findFirst({
            where: { articleName: jobAd.articleName },
            select: { id: true },
        }),
        create: async () => {
            const createdJobAd = await jobAdOperations.create.internalCall({
                data: {
                    ...jobAd,
                    companyId: (withImage ? company : companyWithLogo).id,
                },
            })
            await jobAdOperations.updateApplyLink.internalCall({
                implementationParams: { jobAdId: createdJobAd.id },
                params: { linkId: createdJobAd.applyLinkId },
                data: { url: 'https://example.com/jobb' },
            })
            if (archived) {
                await jobAdOperations.update.internalCall({ params: { id: createdJobAd.id }, data: { archived } })
            }
            if (!withImage) return

            // jobAdOperations.create makes the cover CmsImage but has no way to point it at an
            // actual image, so the image is connected here.
            await prisma.article.update({
                where: {
                    id: createdJobAd.articleId
                },
                data: {
                    coverImage: {
                        update: {
                            image: {
                                connect: {
                                    id: image.id
                                }
                            }
                        }
                    }
                }
            })
        },
        update: () => {},
    })))
})

import { companyOperations } from '@/services/careers/companies/operations'
import { defineSeedOperation } from '@/seeder/src/defineSeedOperation'
import { upsert } from '@/seeder/src/upsert'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import type { PrismaClient } from '@/prisma-generated-pn-client'

const COMPANY_COUNT = 100

const SPONSORS_BY_INDEX = {
    0: { sponsorTier: 'SPONSOR', website: 'https://www.vevcom.no' },
    1: { sponsorTier: 'SPONSOR', website: null },
} as const

const devCompanySponsor = (index: number) =>
    SPONSORS_BY_INDEX[index as keyof typeof SPONSORS_BY_INDEX] ?? { sponsorTier: 'NONE', website: null }

export const devCompanyName = (index: number) => `dev_companies_${index}`

export const seedDevCompanies = defineSeedOperation(async (prisma: PrismaClient) => {
    const { Company } = prisma8Of(prisma).orm.public
    await Promise.all(Array.from({ length: COMPANY_COUNT }).map((_, index) => upsert({
        checkExistence: () => Company.where({ name: devCompanyName(index) }).select('id').first(),
        create: async () => {
            const company = await companyOperations.create.internalCall({
                data: {
                    name: devCompanyName(index),
                    description: `${devCompanyName(index)} description`,
                }
            })
            await orNotFound(
                Company.whereUnique({ id: company.id }).select('id').updateFirst(devCompanySponsor(index))
            )
        },
        update: () => {},
    })))
})

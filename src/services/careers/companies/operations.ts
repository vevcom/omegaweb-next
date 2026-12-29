import '@ow-server-only'
import { companyContract } from './contract'
import { companyLogoCollection } from './companyLogoCollection'
import { withLogo } from './withLogo'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { imageUploadTransaction } from '@/services/images/subservice/constants'
import { defineOperation } from '@/services/serviceOperation'
import { invalidateCompanySessionData } from '@/services/auth/invalidateSession'
import { takeAdvisoryLock } from '@/lib/advisoryLocks'
import { implementSearchOperation } from '@/services/search/implement'
import { careerLinks } from '@/app/(careers)/links'
import { CompanySponsorTier } from '@/prisma-generated-pn-types'
import type { CompanyExpanded, SponsorCompany } from './types'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'

export const companyOperations = {
    create: defineOperation(companyContract.create, {
        read: false,
        operation: async ({ prisma, data }) => await prisma8Of(prisma).orm.public.Company.create(data),
    }),
    readSponsors: defineOperation(companyContract.readSponsors, {
        read: true,
        operation: async ({ prisma }): Promise<SponsorCompany[]> => await companiesInOrder(prisma)
            .where(({ sponsorTier }) => sponsorTier.neq(CompanySponsorTier.NONE))
            .select('id', 'name', 'website', 'sponsorTier')
            .all()
    }),
    read: defineOperation(companyContract.read, {
        read: true,
        authorizerData: ({ params }) => ({ companyId: params.id }),
        operation: ({ prisma, params: { id } }): Promise<CompanyExpanded> => prisma8Of(prisma).orm.public.Company
            .with(withLogo)
            .whereUnique({ id })
            .firstOrThrow(),
    }),
    readPage: defineOperation(companyContract.readPage, {
        read: true,
        operation: async ({ prisma, params: { paging: { page: { cursor, pageSize }, details: { name } } } }) => (
            await companiesInOrder(prisma)
                .with(companies => name !== undefined && companies.where(company => company.name.ilike(`%${name}%`)))
                .with(companies => cursor && companies.cursor(cursor))
                .limit(pageSize)
                .all()
        )
    }),
    search: implementSearchOperation(companyContract.search, {
        find: async ({ prisma, query, take }) => await companiesInOrder(prisma)
            .where(({ name }) => name.ilike(`%${query}%`))
            .with(found => take !== undefined && found.limit(take))
            .all(),
        toSearchResult: company => ({
            key: `company-${company.id}`,
            href: careerLinks.company(company),
            label: company.name,
            image: company.logoImage,
        }),
    }),
    update: defineOperation(companyContract.update, {
        read: false,
        authorizerData: ({ params }) => ({ companyId: params.id }),
        operation: async ({ prisma, params: { id }, data }) => {
            await orNotFound(prisma8Of(prisma).orm.public.Company.whereUnique({ id }).select('id').updateFirst(data))
        },
    }),
    updateName: defineOperation(companyContract.updateName, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params: { id }, data }) => {
            await orNotFound(prisma8Of(prisma).orm.public.Company.whereUnique({ id }).select('id').updateFirst(data))
            // The sessions of the company's users carry its name.
            await invalidateCompanySessionData(prisma, id)
        },
    }),
    updateSponsorTier: defineOperation(companyContract.updateSponsorTier, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params: { id }, data: { sponsorTier } }) => {
            await takeAdvisoryLock(prisma, 'companySponsorTier')

            const { Company } = prisma8Of(prisma).orm.public
            if (sponsorTier === CompanySponsorTier.MAIN) {
                await Company
                    .where({ sponsorTier: CompanySponsorTier.MAIN })
                    .where(company => company.id.neq(id))
                    .updateAndCount({ sponsorTier: CompanySponsorTier.SPONSOR })
            }
            await orNotFound(Company.whereUnique({ id }).select('id').updateFirst({ sponsorTier }))
        },
    }),
    updateLogo: defineOperation(companyContract.updateLogo, {
        read: false,
        authorizerData: ({ params }) => ({ companyId: params.id }),
        transaction: 'OPENS',
        operation: async ({ prisma, params: { id }, data }) =>
            // The upload writes the file before the database, so it needs more than the default
            // transaction timeout.
            prisma.$transaction(async tx => {
                const { Company } = prisma8Of(tx).orm.public
                const company = await Company.whereUnique({ id }).select('name', 'logoImageId').firstOrThrow()
                const uploadedImage = await companyLogoCollection.internal.uploadImage.internalCall({
                    prisma: tx,
                    data: {
                        imageFile: data.imageFile,
                        imageName: 'Logo',
                        imageAlt: `Logoen til ${company.name}`.slice(0, 100),
                    },
                })
                await orNotFound(
                    Company.whereUnique({ id }).select('id').updateFirst({ logoImageId: uploadedImage.id })
                )
                // The previous logo is an upload owned by this company alone, so nothing else shows it.
                if (company.logoImageId !== null) {
                    await companyLogoCollection.internal.destroyImage.internalCall({
                        prisma: tx,
                        params: { imageId: company.logoImageId },
                    })
                }
                return uploadedImage
            }, imageUploadTransaction),
    }),
    destroy: defineOperation(companyContract.destroy, {
        read: false,
        transaction: 'OPENS',
        operation: async ({ prisma, params: { id } }) => {
            await prisma.$transaction(async tx => {
                const company = await orNotFound(
                    prisma8Of(tx).orm.public.Company.whereUnique({ id }).select('logoImageId').deleteFirst()
                )
                if (company.logoImageId !== null) {
                    await companyLogoCollection.internal.destroyImage.internalCall({
                        prisma: tx,
                        params: { imageId: company.logoImageId },
                    })
                }
            })
        },
    }),
    imageCollection: companyLogoCollection,
} as const

/** The companies with their logos, the main sponsor first, then the sponsors, then the rest. */
function companiesInOrder(prisma: PrismaPossibleTransaction<false>) {
    return prisma8Of(prisma).orm.public.Company
        .with(withLogo)
        .orderBy([({ sponsorTier }) => sponsorTier.asc(), ({ id }) => id.asc()])
}

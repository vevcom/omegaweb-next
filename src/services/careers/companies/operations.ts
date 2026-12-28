import '@ow-server-only'
import { companyContract } from './contract'
import { companyPageOrder, logoIncluder, sponsorSelection } from './constants'
import { companyLogoCollection } from './companyLogoCollection'
import { defineOperation } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'
import { invalidateCompanySessionData } from '@/services/auth/invalidateSession'
import { takeAdvisoryLock } from '@/lib/advisoryLocks'
import { orderByOf, sortedPageSelection } from '@/lib/paging/sortedPageSelection'
import { implementSearchOperation } from '@/services/search/implement'
import { companyRoutes } from '@/app/(careers)/career/companies/routes'
import { socialInputsSelection } from '@/services/socialIcons/constants'
import { implementSocialIconsUpdate } from '@/services/socialIcons/implement'
import { ownedSocialIcons } from '@/services/socialIcons/ownedSocialIcons'
import { CompanySponsorTier } from '@/prisma-generated-pn-types'
import type { SponsorCompany } from './types'

export const companyOperations = {
    create: defineOperation(companyContract.create, {
        read: false,
        operation: ({ prisma, data }) => prisma.company.create({ data }),
    }),
    readSponsors: defineOperation(companyContract.readSponsors, {
        read: true,
        operation: async ({ prisma }): Promise<SponsorCompany[]> => await prisma.company.findMany({
            where: {
                sponsorTier: { not: CompanySponsorTier.NONE },
            },
            orderBy: orderByOf(companyPageOrder),
            select: sponsorSelection,
        })
    }),
    read: defineOperation(companyContract.read, {
        read: true,
        authorizerData: ({ params }) => ({ companyId: params.id }),
        operation: async ({ prisma, params: { id } }) => {
            const company = await prisma.company.findUniqueOrThrow({
                where: { id },
                include: { ...logoIncluder, socialIcons: { select: socialInputsSelection } },
            })
            return { ...company, socialIcons: ownedSocialIcons(company.socialIcons) }
        },
    }),
    readPage: defineOperation(companyContract.readPage, {
        read: true,
        operation: async ({ prisma, params: { paging } }) => await prisma.company.findMany({
            ...sortedPageSelection(paging.page, companyPageOrder, {
                name: { contains: paging.details.name, mode: 'insensitive' },
            }),
            include: logoIncluder,
        }),
    }),
    search: implementSearchOperation(companyContract.search, {
        find: ({ prisma, query, take }) => prisma.company.findMany({
            take,
            where: { name: { contains: query, mode: 'insensitive' } },
            orderBy: orderByOf(companyPageOrder),
            include: logoIncluder,
        }),
        toSearchResult: company => ({
            key: `company-${company.id}`,
            href: companyRoutes.company(company).href,
            label: company.name,
            image: company.logoImage,
        }),
    }),
    update: defineOperation(companyContract.update, {
        read: false,
        authorizerData: ({ params }) => ({ companyId: params.id }),
        operation: async ({ prisma, params: { id }, data }) => {
            await prisma.company.update({
                where: { id },
                data,
            })
        },
    }),
    updateName: defineOperation(companyContract.updateName, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params: { id }, data }) => {
            await prisma.company.update({
                where: { id },
                data,
            })
            // The sessions of the company's users carry its name.
            await invalidateCompanySessionData(prisma, id)
        },
    }),
    updateSponsorTier: defineOperation(companyContract.updateSponsorTier, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params: { id }, data: { sponsorTier } }) => {
            await takeAdvisoryLock(prisma, 'companySponsorTier')

            if (sponsorTier === CompanySponsorTier.MAIN) {
                await prisma.company.updateMany({
                    where: {
                        sponsorTier: CompanySponsorTier.MAIN,
                        id: { not: id },
                    },
                    data: { sponsorTier: CompanySponsorTier.SPONSOR },
                })
            }
            await prisma.company.update({
                where: { id },
                data: { sponsorTier },
            })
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
                const company = await tx.company.findUniqueOrThrow({
                    where: { id },
                    select: { name: true, logoImageId: true },
                })
                const uploadedImage = await companyLogoCollection.internal.uploadImage.internalCall({
                    prisma: tx,
                    data: {
                        imageFile: data.imageFile,
                        imageName: 'Logo',
                        imageAlt: `Logoen til ${company.name}`.slice(0, 100),
                    },
                })
                await tx.company.update({
                    where: { id },
                    data: { logoImageId: uploadedImage.id },
                })
                // The previous logo is an upload owned by this company alone, so nothing else shows it.
                if (company.logoImageId !== null) {
                    await companyLogoCollection.internal.destroyImage.internalCall({
                        prisma: tx,
                        params: { imageId: company.logoImageId },
                    })
                }
                return uploadedImage
            }, { timeout: 20000 }),
    }),
    updateSocialIcons: implementSocialIconsUpdate(companyContract.updateSocialIcons, {
        authorizerData: ({ implementationParams }) => implementationParams,
    }),
    destroy: defineOperation(companyContract.destroy, {
        read: false,
        transaction: 'OPENS',
        operation: async ({ prisma, params: { id } }) => {
            const jobAds = await prisma.jobAd.count({ where: { companyId: id } })
            if (jobAds > 0) {
                throw new ServiceError(
                    'UNPERMITTED CASCADE',
                    'Bedriften har jobbannonser. Slett dem først, også de som er arkivert.'
                )
            }

            await prisma.$transaction(async tx => {
                const company = await tx.company.delete({
                    where: { id },
                    select: { logoImageId: true },
                })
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

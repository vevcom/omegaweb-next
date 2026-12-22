import { getImageForCmsImageRelation } from './seedImages'
import { cmsImageOperations } from '@/cms/images/operations'
import { cmsParagraphOperations } from '@/cms/paragraphs/operations'
import { cmsLinkOperations } from '@/cms/links/operations'
import { articleOperations } from '@/cms/articles/operations'
import { buildArticleFromConfig, CMS_PARAGRAPHS_DIR } from '@/seeder/src/buildArticleFromConfig'
import { defineSeedOperation } from '@/seeder/src/defineSeedOperation'
import { upsert } from '@/seeder/src/upsert'
import { SpecialCmsArticle, SpecialCmsImage, SpecialCmsLink, SpecialCmsParagraph } from '@/prisma-generated-pn/enums'
import { readFileSync } from 'fs'
import { join } from 'path'
import type { ImagesAvailablieForCms } from './seedImages'
import type { SeedArticleConfig } from '@/seeder/src/buildArticleFromConfig'
import type { PrismaClient } from '@/prisma-generated-pn-client'

/**
 * This object describes the wanted initial configuration of special cms images.
 * Note of course that this is no guarantee the special cms image will contain this image forever
 * but it creates an initial state (i.e. image relation) that is nice for development.
 *
 * Strictly speaking it is not necessary to seed any special cms image, as the cms image api will
 * create the special cms image on runtime if it does not exist - but with a null image relation.
 */
const seedSpecialCmsImageConfig: Record<SpecialCmsImage, ImagesAvailablieForCms> = {
    FRONTPAGE_1: { dynamicImageSeededForCmsName: 'kappemann' },
    FRONTPAGE_2: { dynamicImageSeededForCmsName: 'ohma' },
    FRONTPAGE_3: { dynamicImageSeededForCmsName: 'ov' },
    FRONTPAGE_4: { dynamicImageSeededForCmsName: 'ohma' },
    CAREER_ABOUT: { dynamicImageSeededForCmsName: 'omega_mai' },
}

/**
 * Same idea as seedSpecialCmsImageConfig, but for special cms paragraphs: the file path is
 * resolved relative to CMS_PARAGRAPHS_DIR and read in as the paragraph's initial markdown content.
 */
const seedSpecialCmsParagraphConfig: Record<SpecialCmsParagraph, string> = {
    FRONTPAGE_1: 'frontpage/frontpage_1.md',
    FRONTPAGE_2: 'frontpage/frontpage_2.md',
    FRONTPAGE_3: 'frontpage/frontpage_3.md',
    FRONTPAGE_4: 'frontpage/frontpage_4.md',
    INTEREST_GROUP_GENERAL_INFO: 'interest_groups/general_info.md',
    CAREER_ABOUT: 'career/career_about.md',
    CAREER_PROGRAMMES: 'career/career_programmes.md',
    CAREER_PROGRAMME_CYBERNETICS: 'career/career_programme_cybernetics.md',
    CAREER_PROGRAMME_ELECTRONICS: 'career/career_programme_electronics.md',
    CABIN_CONTRACT: 'cabin/cabin_contract.md',
}

/**
 * Same idea as seedSpecialCmsImageConfig, but for special cms links.
 */
type SeedCmsLinkConfig = Required<Parameters<typeof cmsLinkOperations.update.internalCall>[0]['data']>

const seedSpecialCmsLinkConfig: Record<SpecialCmsLink, SeedCmsLinkConfig> = {
    CAREER_CONTACT: { url: 'mailto:post@contactor.no', text: 'Ta kontakt' },
    CAREER_CYBERNETICS_FIVE_YEAR: { url: 'https://www.ntnu.no/studier/mttk', text: '5-årig master' },
    CAREER_CYBERNETICS_TWO_YEAR: { url: 'https://www.ntnu.no/studier/mitk', text: '2-årig master' },
    CAREER_ELECTRONICS_FIVE_YEAR: { url: 'https://www.ntnu.no/studier/mtelsys', text: '5-årig master' },
    CAREER_ELECTRONICS_TWO_YEAR: { url: 'https://www.ntnu.edu/studies/mselsys', text: '2-årig master' },
    FRONTPAGE_1: {
        url: '/articles',
        text: 'Les mer'
    },
    FRONTPAGE_2: {
        url: '/articles',
        text: 'Les mer'
    },
    FRONTPAGE_3: {
        url: 'https://contactor.no',
        text: 'Les mer'
    },
    FRONTPAGE_4: {
        url: '/infopages/loccom',
        text: 'Les mer'
    },
}

const seedSpecialCmsArticleConfig: Record<SpecialCmsArticle, SeedArticleConfig> = {
    REPORT_PAGE: {
        name: 'Varslingsside',
        coverImage: {
            image: { dynamicImageSeededForCmsName: 'ov' },
        },
        articleSections: [
            {
                cmsParagraph: {
                    file: 'varsling_info/varsling_info_1.md'
                }
            }
        ]
    },
    NEW_STUDENT_PAGE: {
        name: 'Ny student',
        coverImage: {
            image: { dynamicImageSeededForCmsName: 'kappemann' },
        },
        articleSections: [
            {
                cmsParagraph: {
                    file: 'new_student/new_student_1.md'
                }
            }
        ]
    },
    CABIN_PAGE: {
        name: 'Hytta',
        coverImage: {
            image: { dynamicImageSeededForCmsName: 'ov' },
        },
        articleSections: [
            {
                cmsParagraph: {
                    file: 'cabin/cabin_page_1.md'
                }
            }
        ]
    },
    MAIN_REVUE_INFO: {
        name: 'Omegarevyen',
        coverImage: {
            image: { dynamicImageSeededForCmsName: 'ov' },
        },
        articleSections: [
            {
                cmsParagraph: {
                    file: 'revue/main_revue_info.md'
                }
            }
        ]
    },
}

/**
 * Seeds the special cms images, paragraphs, links and articles - the pieces of content addressed
 * by a fixed `special` enum value rather than by id (the frontpage and career images, paragraphs
 * and links, and special articles like the report page). None of this is strictly necessary,
 * as every one of these self-heals with blank/placeholder content on first read if missing - this
 * just gives a nicer initial state for development.
 */
export const seedSpecialCms = defineSeedOperation(async prisma => {
    await Promise.all([
        ...Object.values(SpecialCmsImage).map(
            special => upsertSpecialCmsImage(prisma, special, seedSpecialCmsImageConfig[special])
        ),
        ...Object.values(SpecialCmsParagraph).map(
            special => upsertSpecialCmsParagraph(prisma, special, seedSpecialCmsParagraphConfig[special])
        ),
        ...Object.values(SpecialCmsLink).map(
            special => upsertSpecialCmsLink(prisma, special, seedSpecialCmsLinkConfig[special])
        ),
        ...Object.values(SpecialCmsArticle).map(
            special => upsertSpecialCmsArticle(prisma, special, seedSpecialCmsArticleConfig[special])
        ),
    ])
})

async function upsertSpecialCmsImage(
    prisma: PrismaClient,
    special: SpecialCmsImage,
    imageConfig: ImagesAvailablieForCms
) {
    return upsert({
        checkExistence: () => prisma.cmsImage.findUnique({
            where: { special },
            select: { id: true }
        }),
        create: async () => {
            const cmsImage = await cmsImageOperations.createSpecial.internalCall({
                params: { special }
            })
            const image = await getImageForCmsImageRelation(imageConfig, prisma)
            return cmsImageOperations.update.internalCall({
                params: { cmsImageId: cmsImage.id },
                data: { imageId: image.id }
            })
        },
        update: () => {},
    })
}

async function upsertSpecialCmsParagraph(
    prisma: PrismaClient,
    special: SpecialCmsParagraph,
    file: string
) {
    return upsert({
        checkExistence: () => prisma.cmsParagraph.findUnique({
            where: { special },
            select: { id: true }
        }),
        create: async () => {
            const paragraph = await cmsParagraphOperations.createSpecial.internalCall({
                params: { special }
            })
            return cmsParagraphOperations.updateContent.internalCall({
                params: { paragraphId: paragraph.id },
                data: { markdown: readFileSync(join(CMS_PARAGRAPHS_DIR, file), 'utf-8') }
            })
        },
        update: () => {},
    })
}

async function upsertSpecialCmsLink(
    prisma: PrismaClient,
    special: SpecialCmsLink,
    link: SeedCmsLinkConfig
) {
    return upsert({
        checkExistence: () => prisma.cmsLink.findUnique({
            where: { special },
            select: { id: true }
        }),
        create: async () => {
            const cmsLink = await cmsLinkOperations.createSpecial.internalCall({
                params: { special }
            })
            return cmsLinkOperations.update.internalCall({
                params: { linkId: cmsLink.id },
                data: link
            })
        },
        update: () => {},
    })
}

async function upsertSpecialCmsArticle(
    prisma: PrismaClient,
    special: SpecialCmsArticle,
    article: SeedArticleConfig
) {
    return upsert({
        checkExistence: () => prisma.article.findUnique({
            where: { special },
            select: { id: true }
        }),
        create: () => createSpecialCmsArticle(prisma, special, article),
        update: () => {},
    })
}

async function createSpecialCmsArticle(
    prisma: PrismaClient,
    special: SpecialCmsArticle,
    article: SeedArticleConfig
) {
    const createdArticle = await articleOperations.createSpecial.internalCall({
        params: { special }
    })

    // A special article is its owner's, and the seeder needs no owner's authorizer, so it writes through the cms itself.
    await buildArticleFromConfig({
        updateName: data => articleOperations.update.internalCall({ params: { articleId: createdArticle.id }, data }),
        updateCoverImage: data => cmsImageOperations.update.internalCall({
            params: { cmsImageId: createdArticle.coverImage.id },
            data,
        }),
        addSection: data => articleOperations.addSection.internalCall({ params: { articleId: createdArticle.id }, data }),
        updateSectionParagraph: (paragraphId, data) => cmsParagraphOperations.updateContent.internalCall({
            params: { paragraphId },
            data,
        }),
        updateSectionImage: (cmsImageId, data) => cmsImageOperations.update.internalCall({ params: { cmsImageId }, data }),
        updateSectionLink: (linkId, data) => cmsLinkOperations.update.internalCall({ params: { linkId }, data }),
        article,
        prisma,
    })

    return createdArticle
}

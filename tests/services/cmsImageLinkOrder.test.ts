import { Session } from '@/auth/session/Session'
import { Smorekopp } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { articleCategoryOperations } from '@/services/articleCategories/operations'
import { cabinArticleOperations } from '@/services/cabin/article/operations'
import { careersFrontpageOperations } from '@/services/careers/frontpage/operations'
import { jobAdOperations } from '@/services/careers/jobAds/operations'
import { eventOperations } from '@/services/events/operations'
import { frontpageOperations } from '@/services/frontpage/operations'
import { committeeOperations } from '@/services/groups/committees/operations'
import { interestGroupOperations } from '@/services/groups/interestGroups/operations'
import { newsOperations } from '@/services/news/operations'
import { newStudentOperations } from '@/services/newStudent/operations'
import { reportOperations } from '@/services/report/operations'
import { defaultRevuePalette } from '@/app/(revue)/_lib/revueTheme'
import { revueFrontpageOperations } from '@/services/revue/frontpage/operations'
import { revueGroupOperations } from '@/services/revue/groups/operations'
import { revueOperations } from '@/services/revue/operations'
import { productOperations } from '@/services/shop/product/operations'
import { createAdministrators } from 'tests/eventSetup'
import { createImageInCollectionAdministratedBy } from 'tests/imageCollections'
import { beforeAll, describe, expect, test } from '@jest/globals'
import type { SessionMaybeUser } from '@/auth/session/Session'
import type { Permission } from '@/prisma-generated-pn-types'

type Update = {
    params: { cmsImageId: number },
    data: { imageId?: number, name?: string },
    session: SessionMaybeUser,
}
type Owned = { cmsImageId: number, update: (args: Update) => Promise<unknown> }
type Owner = { owner: string, permission: Permission, make: () => Promise<Owned> }

const missingId = 2_000_000_000
const day = 24 * 60 * 60 * 1000

/** Every owner of cms images, with one of its own to link an image into. */
const owners: Owner[] = [
    {
        owner: 'a product',
        permission: 'SHOP_ADMIN',
        make: async () => {
            const { id, imageId } = await productOperations.create.internalCall({
                data: { name: 'Lenkevare', description: '' },
            })
            const implementationParams = { productId: id }
            return {
                cmsImageId: imageId,
                update: args => productOperations.updateCmsImage({ ...args, implementationParams }),
            }
        },
    },
    {
        owner: 'an event',
        permission: 'EVENT_ADMIN',
        make: async () => {
            const { id } = await eventOperations.create.internalCall({
                params: {},
                data: {
                    kind: 'COMPANY_PRESENTATION',
                    name: 'Lenkefest',
                    eventStart: new Date(Date.now() + day),
                    eventEnd: new Date(Date.now() + 2 * day),
                    tagIds: [],
                    visibilityAdminRequirements: await createAdministrators('lenkefest'),
                },
            })
            const { coverImageId } = await prisma.event.findUniqueOrThrow({ where: { id } })
            return {
                cmsImageId: coverImageId,
                update: args => eventOperations.updateCmsCoverImage({ ...args, implementationParams: { eventId: id } }),
            }
        },
    },
    {
        owner: 'the frontpage',
        permission: 'FRONTPAGE_ADMIN',
        make: async () => ({
            cmsImageId: (await frontpageOperations.cmsImages.read.internalCall({ params: { special: 'FRONTPAGE_1' } })).id,
            update: args => frontpageOperations.cmsImages.update(args),
        }),
    },
    {
        owner: 'the careers frontpage',
        permission: 'JOBAD_ADMIN',
        make: async () => ({
            cmsImageId: (await careersFrontpageOperations.cmsImages.read.internalCall({
                params: { special: 'CAREER_ABOUT' },
            })).id,
            update: args => careersFrontpageOperations.cmsImages.update(args),
        }),
    },
    ...articleOwners('the cabin article', 'CABIN_ADMIN', async () => ({
        articleId: (await cabinArticleOperations.read.internalCall({})).id,
        cover: args => cabinArticleOperations.article.coverImage(args),
        section: args => cabinArticleOperations.article.sections.cmsImage(args),
    })),
    ...articleOwners('the report article', 'REPORT_ADMIN', async () => ({
        articleId: (await reportOperations.read.internalCall({})).id,
        cover: args => reportOperations.article.coverImage(args),
        section: args => reportOperations.article.sections.cmsImage(args),
    })),
    ...articleOwners('the new student article', 'NEW_STUDENT_ADMIN', async () => ({
        articleId: (await newStudentOperations.read.internalCall({})).id,
        cover: args => newStudentOperations.article.coverImage(args),
        section: args => newStudentOperations.article.sections.cmsImage(args),
    })),
    ...articleOwners('the main revue info', 'REVUE_ADMIN', async () => ({
        articleId: (await revueFrontpageOperations.mainRevueInfo.read.internalCall({})).id,
        cover: args => revueFrontpageOperations.mainRevueInfo.article.coverImage(args),
        section: args => revueFrontpageOperations.mainRevueInfo.article.sections.cmsImage(args),
    })),
    ...articleOwners('an article of a category', 'ARTICLE_CATEGORY_ADMIN', async kind => {
        const { id } = await articleCategoryOperations.create.internalCall({
            data: {
                name: `Lenke ${kind}`,
                description: '',
                visibilityAdminRequirements: await createAdministrators(`lenkekategori-${kind}`),
                visibilityRegularRequirements: [],
            },
        })
        const implementationParams = { articleCategoryId: id }
        return {
            articleId: (await articleCategoryOperations.addArticleToCategory.internalCall({ params: { id } })).id,
            cover: args => articleCategoryOperations.article.coverImage({ ...args, implementationParams }),
            section: args => articleCategoryOperations.article.sections.cmsImage({ ...args, implementationParams }),
        }
    }),
    ...articleOwners('a committee', 'COMMITTEE_ADMIN', async kind => {
        const { shortName, committeeArticleId } = await committeeOperations.create.internalCall({
            data: { name: `Lenke ${kind}`, shortName: `lenke-${kind}` },
        })
        const implementationParams = { shortName }
        return {
            articleId: committeeArticleId,
            cover: args => committeeOperations.article.coverImage({ ...args, implementationParams }),
            section: args => committeeOperations.article.sections.cmsImage({ ...args, implementationParams }),
        }
    }),
    ...articleOwners('a job ad', 'JOBAD_ADMIN', async kind => {
        const company = await prisma.company.create({
            data: { name: `Lenke ${kind} AS`, description: '' },
        })
        const { id, articleId } = await jobAdOperations.create.internalCall({
            data: {
                articleName: `Lenkesmed ${kind}`,
                companyId: company.id,
                description: '',
                type: 'PART_TIME',
                applicationDeadline: new Date(Date.now() + day),
                rollingDueDate: false,
            },
        })
        const implementationParams = { jobAdId: id }
        return {
            articleId,
            cover: args => jobAdOperations.article.coverImage({ ...args, implementationParams }),
            section: args => jobAdOperations.article.sections.cmsImage({ ...args, implementationParams }),
        }
    }),
    ...articleOwners('a news article', 'NEWS_ADMIN', async kind => {
        const { id, articleId } = await newsOperations.create.internalCall({
            data: {
                name: `Lenkenytt ${kind}`,
                description: '',
                visibilityAdminRequirements: await createAdministrators(`lenkenytt-${kind}`),
                visibilityRegularRequirements: [],
            },
        })
        const implementationParams = { newsId: id }
        return {
            articleId,
            cover: args => newsOperations.article.coverImage({ ...args, implementationParams }),
            section: args => newsOperations.article.sections.cmsImage({ ...args, implementationParams }),
        }
    }),
    ...articleOwners('a revue', 'REVUE_ADMIN', async kind => {
        const { id } = await revueOperations.create.internalCall({
            data: { year: kind === 'cover' ? 1951 : 1952, name: `Lenkerevyen ${kind}`, ...defaultRevuePalette },
        })
        const { articleId } = await prisma.revue.findUniqueOrThrow({ where: { id } })
        const implementationParams = { revueId: id }
        return {
            articleId,
            cover: args => revueOperations.article.coverImage({ ...args, implementationParams }),
            section: args => revueOperations.article.sections.cmsImage({ ...args, implementationParams }),
        }
    }),
    ...articleOwners('the teaser of a revue', 'REVUE_ADMIN', async kind => {
        const { id } = await revueOperations.create.internalCall({
            data: { year: kind === 'cover' ? 1953 : 1954, name: `Teaserrevyen ${kind}`, ...defaultRevuePalette },
        })
        const { id: articleId } = await revueOperations.readTeaserArticle.internalCall({
            params: { year: kind === 'cover' ? 1953 : 1954 },
        })
        const implementationParams = { revueId: id }
        return {
            articleId,
            cover: args => revueOperations.teaserArticle.coverImage({ ...args, implementationParams }),
            section: args => revueOperations.teaserArticle.sections.cmsImage({ ...args, implementationParams }),
        }
    }),
    {
        owner: 'the section of an interest group',
        permission: 'INTEREST_GROUP_ADMIN',
        make: async () => {
            const { id, articleSectionId } = await interestGroupOperations.create.internalCall({
                data: { name: 'Lenkeklubben' },
            })
            const implementationParams = { interestGroupId: id }
            return {
                cmsImageId: await addImageToSection(articleSectionId),
                update: args => interestGroupOperations.articleSection.cmsImage({ ...args, implementationParams }),
            }
        },
    },
    {
        owner: 'the section of a revue group',
        permission: 'REVUE_ADMIN',
        make: async () => {
            const { id, articleSectionId } = await revueGroupOperations.create.internalCall({
                params: {},
                data: { type: 'REVUE_SUB_GROUP', name: 'Lenkebandet' },
            })
            const implementationParams = { revueGroupId: id }
            return {
                cmsImageId: await addImageToSection(articleSectionId),
                update: args => revueGroupOperations.articleSection.cmsImage({ ...args, implementationParams }),
            }
        },
    },
]

describe.each(owners)('an image linked into a cms image of $owner', ({ owner, permission, make }) => {
    let owned: Owned
    let imageId: number
    let foreignId: number
    const editor = sessionWith(permission)

    beforeAll(async () => {
        owned = await make()
        const position = owners.findIndex(other => other.owner === owner)
        imageId = await createImageInCollectionAdministratedBy(`lenke-${position}`)
        foreignId = (await prisma.cmsImage.create({ data: {} })).id
    })

    const link = (linked: number, session: SessionMaybeUser, cmsImageId = owned.cmsImageId) => (
        answerOf(owned.update({ params: { cmsImageId }, data: { imageId: linked }, session }))
    )
    const rename = (session: SessionMaybeUser, cmsImageId: number) => (
        answerOf(owned.update({ params: { cmsImageId }, data: { name: `kapret ${owner}` }, session }))
    )

    test('is answered the same whether the image exists or not to one who may not edit', async () => {
        for (const session of [Session.empty(), sessionWith('IMAGE_ADMIN')]) {
            const refused = await rename(session, owned.cmsImageId)

            expect(refused).toMatchObject({ errorCode: 'UNAUTHENTICATED' })
            expect(await link(imageId, session)).toEqual(refused)
            expect(await link(missingId, session)).toEqual(refused)
            expect(await link(missingId, session, missingId)).toEqual(refused)
        }
    })

    test('is refused for the cms image first to one who may edit', async () => {
        const messages = [{ message: 'CMS-bildet finnes ikke, eller hører ikke til her' }]

        for (const cmsImageId of [foreignId, missingId]) {
            expect(await link(imageId, editor, cmsImageId)).toMatchObject({ errors: messages })
            expect(await link(missingId, editor, cmsImageId)).toMatchObject({ errors: messages })
            expect(await link(imageId, sessionWith(permission, 'IMAGE_ADMIN'), cmsImageId))
                .toEqual(await rename(editor, cmsImageId))
        }
        expect(await prisma.cmsImage.findUniqueOrThrow({ where: { id: foreignId } })).toMatchObject({ imageId: null })
    })

    test('is refused to one who may edit when it does not exist, or they do not administrate its collection', async () => {
        for (const session of [editor, sessionWith(permission, 'IMAGE_ADMIN')]) {
            expect(await link(missingId, session)).toMatchObject({
                errors: [{ message: `Fant ikke bildet med ID ${missingId}` }],
            })
        }
        expect(await link(imageId, editor)).toEqual({
            errorCode: 'UNAUTHENTICATED',
            errors: [{ message: 'Du kan bare bruke bilder fra samlinger du administrerer' }],
        })
        expect(await prisma.cmsImage.findUniqueOrThrow({ where: { id: owned.cmsImageId } }))
            .not.toMatchObject({ imageId })
    })

    test('is linked by one who may edit and administrates its collection', async () => {
        await link(imageId, sessionWith(permission, 'IMAGE_ADMIN'))

        expect(await prisma.cmsImage.findUniqueOrThrow({ where: { id: owned.cmsImageId } })).toMatchObject({ imageId })
    })
})

function sessionWith(...permissions: Permission[]) {
    return Session.fromJsObject({ user: null, permissions, memberships: [] })
}

/** What the caller is told, the same shape whether the update went through or not. */
async function answerOf(update: Promise<unknown>) {
    try {
        await update
        return { errorCode: null, errors: [] }
    } catch (error) {
        if (!(error instanceof Smorekopp)) throw error
        return { errorCode: error.errorCode, errors: error.errors }
    }
}

/** The two cms images of an owner's article, its cover and the one of a section in it. */
function articleOwners(
    owner: string,
    permission: Permission,
    make: (kind: 'cover' | 'section') => Promise<{ articleId: number } & Record<'cover' | 'section', Owned['update']>>,
): Owner[] {
    return [
        {
            owner: `${owner}, its cover`,
            permission,
            make: async () => {
                const { articleId, cover } = await make('cover')
                const { coverImageId } = await prisma.article.findUniqueOrThrow({ where: { id: articleId } })
                return { cmsImageId: coverImageId, update: cover }
            },
        },
        {
            owner: `${owner}, a section of it`,
            permission,
            make: async () => {
                const { articleId, section } = await make('section')
                const { id } = await prisma.articleSection.create({ data: { articleId, order: 1000 } })
                return { cmsImageId: await addImageToSection(id), update: section }
            },
        },
    ]
}

async function addImageToSection(id: number) {
    const { cmsImage } = await prisma.articleSection.update({
        where: { id },
        data: { cmsImage: { create: {} } },
        select: { cmsImage: { select: { id: true } } },
    })
    if (!cmsImage) throw new Error('The section got no image')
    return cmsImage.id
}

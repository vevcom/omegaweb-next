import { prisma } from '@/prisma-pn-client-instance'
import { articleSectionOperations } from '@/cms/articleSections/operations'
import { expectNotFound } from 'tests/expectNotFound'
import { describe, expect, test } from '@jest/globals'

describe('removing the last part of a section', () => {
    test('takes the section away in an article, and leaves it empty outside one', async () => {
        const inArticle = await sectionWithParagraph()
        await articleSectionOperations.removePartInArticle.internalCall({
            params: { articleSectionId: inArticle.id },
            data: { part: 'cmsParagraph' },
        })
        expect(await prisma.articleSection.findUnique({ where: { id: inArticle.id } })).toBeNull()

        const outside = await sectionWithParagraph()
        await articleSectionOperations.removePartKeepingSection.internalCall({
            params: { articleSectionId: outside.id },
            data: { part: 'cmsParagraph' },
        })
        expect(await prisma.articleSection.findUnique({ where: { id: outside.id }, include: { cmsParagraph: true } }))
            .toMatchObject({ id: outside.id, cmsParagraph: null })
    })
})

function sectionWithParagraph() {
    return prisma.articleSection.create({ data: { cmsParagraph: { create: {} } } })
}

describe('the parts of a section', () => {
    test('are created empty and put in it one at a time, and only one of each', async () => {
        const { id: articleSectionId } = await prisma.articleSection.create({ data: {} })
        const add = (part: 'cmsImage' | 'cmsParagraph' | 'cmsLink') => (
            articleSectionOperations.addPart.internalCall({ params: { articleSectionId }, data: { part } })
        )

        expect(await add('cmsLink')).toMatchObject({ cmsImage: null, cmsParagraph: null, cmsLink: { text: 'Lenke' } })
        expect(await add('cmsImage')).toMatchObject({ cmsImage: { image: null }, cmsParagraph: null, cmsLink: {} })
        await expect(add('cmsLink')).rejects.toMatchObject({ errorCode: 'BAD PARAMETERS' })
        expect(await prisma.cmsLink.count({ where: { articleSectionId } })).toBe(1)
    })

    test('are not found where there is no section, nor is the section', async () => {
        const params = { articleSectionId: -1 }
        const links = await prisma.cmsLink.count()
        await expectNotFound(
            () => articleSectionOperations.addPart.internalCall({ params, data: { part: 'cmsLink' } }),
            () => articleSectionOperations.removePartInArticle.internalCall({ params, data: { part: 'cmsLink' } }),
            () => articleSectionOperations.update.internalCall({ params, data: { imageSize: 200 } }),
            () => articleSectionOperations.destroy.internalCall({ params }),
        )
        expect(await prisma.cmsLink.count()).toBe(links)
    })
})

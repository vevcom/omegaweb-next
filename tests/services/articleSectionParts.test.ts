import { prisma } from '@/prisma-pn-client-instance'
import { articleSectionOperations } from '@/cms/articleSections/operations'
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

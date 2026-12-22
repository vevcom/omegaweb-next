import { articleDataFieldSchemas, articleParamsFieldSchemas } from './schemas'
import { articleSectionContract } from '@/services/cms/articleSections/contract'
import { cmsImageContract } from '@/services/cms/images/contract'
import { defineSubContract, returns } from '@/services/serviceContract'
import type { ExpandedArticle } from './types'

const articleId = articleParamsFieldSchemas.pick({ articleId: true })
const special = articleParamsFieldSchemas.pick({ special: true })
const name = articleDataFieldSchemas.pick({ name: true })

/**
 * What an owner of articles implements: the article's name, its sections added and put in order,
 * its cover image, which is a cms image, and its sections, which are `articleSectionContract` held
 * whole, so an owner implements the article and its sections at once, their authorizers grouped the same way.
 */
export const articleContract = defineSubContract('article', {
    update: {
        params: articleId,
        data: name.partial(),
        returns: returns<ExpandedArticle>(),
    },
    addSection: { params: articleId, data: articleDataFieldSchemas.pick({ includeParts: true, afterSectionId: true }) },
    reorderSections: { params: articleId, data: articleDataFieldSchemas.pick({ sectionIds: true }) },
    coverImage: cmsImageContract.update,
    sections: articleSectionContract,
})

/**
 * An article read or destroyed by its id, which an owner of many articles offers, and an owner of one
 * special article does not.
 */
export const articleByIdContract = defineSubContract('articleById', {
    read: { params: articleId },
    destroy: { params: articleId },
})

export const articleInternalContract = defineSubContract('articleInternal', {
    create: { data: name.partial() },
    createSpecial: { params: special },
    readSpecial: { params: special },
    /** The special article of one owner, which names it when it makes the operation. */
    readOwnSpecial: {},
})

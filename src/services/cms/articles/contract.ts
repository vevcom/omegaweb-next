import { articleSchemas } from './schemas'
import { cmsImageContract } from '@/services/cms/images/contract'
import { defineSubContract, returns } from '@/services/serviceContract'
import type { ExpandedArticle } from './types'

/**
 * What an owner of articles implements: the article's name, its sections added and put in order,
 * and its cover image, which is a cms image. The sections themselves are `articleSectionContract`'s.
 */
export const articleContract = defineSubContract('article', {
    update: {
        params: articleSchemas.params.update,
        data: articleSchemas.data.update,
        returns: returns<ExpandedArticle>(),
    },
    addSection: { params: articleSchemas.params.addSection, data: articleSchemas.data.addSection },
    reorderSections: { params: articleSchemas.params.reorderSections, data: articleSchemas.data.reorderSections },
    coverImage: cmsImageContract.update,
})

/**
 * An article read or destroyed by its id, which an owner of many articles offers, and an owner of one
 * special article does not.
 */
export const articleByIdContract = defineSubContract('articleById', {
    read: { params: articleSchemas.params.read },
    destroy: { params: articleSchemas.params.destroy },
})

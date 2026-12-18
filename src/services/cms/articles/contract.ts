import { articleSchemas } from './schemas'
import { articleSectionContract } from '@/services/cms/articleSections/contract'
import { cmsImageContract } from '@/services/cms/images/contract'
import { defineSubContract, returns } from '@/services/serviceContract'
import type { ExpandedArticle } from './types'

/**
 * What an owner of articles implements: the article's name, its sections added and put in order,
 * its cover image, which is a cms image, and its sections, which are `articleSectionContract` held
 * whole, so an owner implements the article and its sections at once, their rules grouped the same way.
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
    sections: articleSectionContract,
})

/**
 * An article read or destroyed by its id, which an owner of many articles offers, and an owner of one
 * special article does not.
 */
export const articleByIdContract = defineSubContract('articleById', {
    read: { params: articleSchemas.params.read },
    destroy: { params: articleSchemas.params.destroy },
})

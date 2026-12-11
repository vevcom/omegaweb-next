import {
    cmsParagraphDataFieldSchemas,
    cmsParagraphInternalParamsFieldSchemas,
    cmsParagraphParamsFieldSchemas,
} from './schemas'
import { defineSubContract } from '@/services/serviceContract'

const paragraphId = cmsParagraphParamsFieldSchemas.pick({ paragraphId: true })
const special = cmsParagraphParamsFieldSchemas.pick({ special: true })
const name = cmsParagraphDataFieldSchemas.pick({ name: true })

/**
 * What an owner of paragraphs implements: the update, and for an owner of special paragraphs the
 * read of one by its name.
 */
export const cmsParagraphContract = defineSubContract('cmsParagraph', {
    read: {
        params: special,
    },
    updateContent: {
        params: paragraphId,
        data: cmsParagraphDataFieldSchemas.pick({ markdown: true }),
    },
})

export const cmsParagraphInternalContract = defineSubContract('cmsParagraphInternal', {
    create: { data: name },
    createSpecial: { params: special },
    destroy: { params: paragraphId },
    update: { params: paragraphId, data: name.partial() },
    isSpecial: { params: cmsParagraphInternalParamsFieldSchemas.pick({ paragraphId: true, special: true }) },
})

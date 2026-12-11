import { cmsParagraphDataFieldSchemas, cmsParagraphParamsFieldSchemas } from './schemas'
import { defineSubContract } from '@/services/serviceContract'

const paragraphId = cmsParagraphParamsFieldSchemas.pick({ paragraphId: true })
const special = cmsParagraphParamsFieldSchemas.pick({ special: true })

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

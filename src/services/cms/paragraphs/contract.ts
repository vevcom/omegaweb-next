import { cmsParagraphSchemas } from './schemas'
import { defineSubContract } from '@/services/serviceContract'

/**
 * What an owner of paragraphs implements: the update, and for an owner of special paragraphs the
 * read of one by its name.
 */
export const cmsParagraphContract = defineSubContract('cmsParagraph', {
    read: {
        params: cmsParagraphSchemas.params.readSpecial,
    },
    updateContent: {
        params: cmsParagraphSchemas.params.updateContent,
        data: cmsParagraphSchemas.data.updateContent,
    },
})

import { cmsParagraphSchemas } from './schemas'
import { defineSubContract } from '@/services/serviceContract'

export const cmsParagraphContract = defineSubContract('cmsParagraph', {
    updateContent: {
        params: cmsParagraphSchemas.params.updateContent,
        data: cmsParagraphSchemas.data.updateContent,
    },
})

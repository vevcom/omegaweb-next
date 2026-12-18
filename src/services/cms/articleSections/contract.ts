import { articleSectionAddressSchema, articleSectionDataFieldSchemas, articleSectionParamsFieldSchemas } from './schemas'
import { cmsImageContract } from '@/services/cms/images/contract'
import { cmsLinkContract } from '@/services/cms/links/contract'
import { cmsParagraphContract } from '@/services/cms/paragraphs/contract'
import { defineSubContract } from '@/services/serviceContract'

const part = articleSectionDataFieldSchemas.pick({ part: true })

/**
 * What an owner of article sections implements: how a section is shown, the parts it is given and
 * has taken away, and those parts, which are the cms paragraph, image and link.
 */
export const articleSectionContract = defineSubContract('articleSection', {
    update: {
        params: articleSectionAddressSchema,
        data: articleSectionDataFieldSchemas.pick({ imageSize: true, position: true, background: true }).partial(),
    },
    addPart: { params: articleSectionAddressSchema, data: part },
    removePart: { params: articleSectionAddressSchema, data: part },
    cmsParagraph: cmsParagraphContract.updateContent,
    cmsImage: cmsImageContract.update,
    cmsLink: cmsLinkContract.update,
})

export const articleSectionInternalContract = defineSubContract('articleSectionInternal', {
    create: { data: articleSectionDataFieldSchemas.pick({ name: true }) },
    destroy: { params: articleSectionAddressSchema },
    removePart: {
        params: articleSectionAddressSchema.and(articleSectionParamsFieldSchemas.pick({ destroyOnEmpty: true })),
        data: part,
    },
})

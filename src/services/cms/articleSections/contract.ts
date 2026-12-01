import { articleSectionSchemas } from './schemas'
import { cmsImageContract } from '@/services/cms/images/contract'
import { cmsLinkContract } from '@/services/cms/links/contract'
import { cmsParagraphContract } from '@/services/cms/paragraphs/contract'
import { defineSubContract } from '@/services/serviceContract'

/**
 * What an owner of article sections implements: how a section is shown, the parts it is given and
 * has taken away, and those parts, which are the cms paragraph, image and link.
 */
export const articleSectionContract = defineSubContract('articleSection', {
    update: { params: articleSectionSchemas.params.update, data: articleSectionSchemas.data.update },
    addPart: { params: articleSectionSchemas.params.addPart, data: articleSectionSchemas.data.addPart },
    removePart: { params: articleSectionSchemas.params.removePart, data: articleSectionSchemas.data.removePart },
    cmsParagraph: cmsParagraphContract.updateContent,
    cmsImage: cmsImageContract.update,
    cmsLink: cmsLinkContract.update,
})

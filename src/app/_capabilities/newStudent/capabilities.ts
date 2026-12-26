import {
    addNewStudentArticleSectionAction,
    addNewStudentArticleSectionPartAction,
    removeNewStudentArticleSectionPartAction,
    reorderNewStudentArticleSectionsAction,
    updateNewStudentArticleAction,
    updateNewStudentArticleCoverImageAction,
    updateNewStudentArticleImageAction,
    updateNewStudentArticleLinkAction,
    updateNewStudentArticleParagraphAction,
    updateNewStudentArticleSectionAction,
} from './actions'
import { newStudentContract } from '@/services/newStudent/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const newStudentCapabilities = defineCapabilities(newStudentContract, {
    article: {
        update: updateNewStudentArticleAction,
        addSection: addNewStudentArticleSectionAction,
        reorderSections: reorderNewStudentArticleSectionsAction,
        coverImage: updateNewStudentArticleCoverImageAction,
        sections: {
            update: updateNewStudentArticleSectionAction,
            addPart: addNewStudentArticleSectionPartAction,
            removePart: removeNewStudentArticleSectionPartAction,
            cmsParagraph: updateNewStudentArticleParagraphAction,
            cmsImage: updateNewStudentArticleImageAction,
            cmsLink: updateNewStudentArticleLinkAction,
        },
    },
})

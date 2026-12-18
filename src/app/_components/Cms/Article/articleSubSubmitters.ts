'use client'
import { Form } from '@/components/Form/Declared/Form'
import { articleContract } from '@/cms/articles/contract'
import { appHref } from '@/lib/sites/href'
import { renameVevenUriInPath } from '@/lib/urlEncoding'

/**
 * The name, edited in place. On some pages the address ends in the article's name and id, so once it
 * is saved the page goes to the address of the new name, and stays where it is on a page whose
 * address ends in none.
 */
export const {
    Submitter: ArticleNameSubSubmitter,
    Field: ArticleNameField,
    Values: ArticleNameValues,
    Editable: ArticleNameEditable,
} = Form.SubSubmitter({
    subContract: articleContract.update,
    navigateOnSuccess: (_, path: string, article) => {
        const renamed = renameVevenUriInPath(path, article.name, article.id)
        return renamed === null || renamed === path ? null : appHref(renamed)
    },
})

/** The order of the sections, dragged into place and saved whole, which a refused drag puts back. */
export const {
    Submitter: ReorderSectionsSubSubmitter,
    Field: ReorderSectionsField,
    Editable: ReorderSectionsEditable,
} = Form.SubSubmitter({
    subContract: articleContract.reorderSections,
    revertToDefaultsOnError: true,
})

/** A section added where its button stands, with the parts it starts with. */
export const { Submitter: AddSectionSubSubmitter, Field: AddSectionField } = Form.SubSubmitter({
    subContract: articleContract.addSection,
})

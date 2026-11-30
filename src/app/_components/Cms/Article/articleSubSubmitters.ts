'use client'
import { Form } from '@/components/Form/Declared/Form'
import { articleContract } from '@/cms/articles/contract'
import { appHref } from '@/lib/sites/href'

/**
 * The name, edited in place. The address holds the name on some pages, so once it is saved the page
 * goes to the address with the new name, and stays where it is on a page whose address holds none.
 */
export const { Submitter: ArticleNameSubSubmitter, Field: ArticleNameField, Values: ArticleNameValues } = Form.SubSubmitter({
    subContract: articleContract.update,
    navigateOnSuccess: (_, { path, name }: { path: string, name: string }, article) => {
        const renamed = path.replace(encodeURIComponent(name), encodeURIComponent(article.name))
        return renamed === path ? null : appHref(renamed)
    },
})

/** A section added where its button stands, with the parts it starts with. */
export const { Submitter: AddSectionSubSubmitter, Field: AddSectionField } = Form.SubSubmitter({
    subContract: articleContract.addSection,
})

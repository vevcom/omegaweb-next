'use client'
import { UpdateArticleSubSubmitter } from './ArticleSubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'
import type { articleContract } from '@/cms/articles/contract'

/** Says the article is empty, with `onlyInEditMode` only in edit mode to those who may change the article. */
export default function EmptyArticle({ onlyInEditMode, capability }: {
    onlyInEditMode: boolean,
    capability: Form.BoundCapability<typeof articleContract.update>,
}) {
    const empty = <i className="flex h-[2em]">Denne artikkelen er tom</i>

    return onlyInEditMode
        ? <Form.Editable submitter={Form.implement(UpdateArticleSubSubmitter, capability)}>{empty}</Form.Editable>
        : empty
}

'use client'
import { UpdateArticleSubmitter } from './ArticleSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { ClientCapabilities } from '@/capabilities/clientCapabilities'
import type { articleContract } from '@/cms/articles/contract'

/** Says the article is empty, with `onlyInEditMode` only in edit mode to those who may change the article. */
export default function EmptyArticle({ onlyInEditMode, capability }: {
    onlyInEditMode: boolean,
    capability: ClientCapabilities.Of<typeof articleContract.update>,
}) {
    const empty = <i className="flex h-[2em]">Denne artikkelen er tom</i>

    return onlyInEditMode
        ? <Form.Editable submitter={Submitter.setCapability(UpdateArticleSubmitter, capability)}>{empty}</Form.Editable>
        : empty
}

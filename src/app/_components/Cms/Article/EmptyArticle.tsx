'use client'
import { Form } from '@/components/Form/Declared/Form'
import type { ArticleSubmitters } from './ArticleSubmitters'
import type { Rule } from '@/services/serviceContract'

/** Says the article is empty, with `onlyInEditMode` only in edit mode to those who may change the article. */
export default function EmptyArticle<EntryRule extends Rule, ImplementationParams>({ onlyInEditMode, submitter }: {
    onlyInEditMode: boolean,
    submitter: Form.BoundSubmitters<ArticleSubmitters<EntryRule, Rule, ImplementationParams>['update']>,
}) {
    const empty = <i className="flex h-[2em]">Denne artikkelen er tom</i>

    return onlyInEditMode ? <Form.Editable submitter={submitter}>{empty}</Form.Editable> : empty
}

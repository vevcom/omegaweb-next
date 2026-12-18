'use client'
import { ArticleNameEditable } from './articleSubSubmitters'

/** Says the article is empty, with `onlyInEditMode` only in edit mode to those who may change the article. */
export default function EmptyArticle({ onlyInEditMode }: { onlyInEditMode: boolean }) {
    const empty = <i className="flex h-[2em]">Denne artikkelen er tom</i>

    return onlyInEditMode ? <ArticleNameEditable>{empty}</ArticleNameEditable> : empty
}

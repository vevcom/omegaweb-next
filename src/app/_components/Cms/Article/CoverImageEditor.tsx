'use client'
import { ArticleEditorContext } from './articleEditorContext'
import { useContext } from 'react'
import type { ReactNode } from 'react'

/** The cover image inside the owner's submitter of it, where an owner's article editor is around the article. */
export default function CoverImageEditor({ children }: { children: ReactNode }) {
    const editor = useContext(ArticleEditorContext)
    return editor ? editor.aroundCoverImage(children) : children
}

'use client'
import { createContext } from 'react'
import type { ReactNode } from 'react'

/**
 * What an owner's article editor gives the cover image, whose submitter must stand nearer to it than
 * that of the sections' images, which is around the whole article.
 */
export const ArticleEditorContext = createContext<{
    aroundCoverImage: (coverImage: ReactNode) => ReactNode,
        } | null>(null)

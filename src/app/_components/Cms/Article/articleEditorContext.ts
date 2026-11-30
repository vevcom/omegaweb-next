'use client'
import { createContext } from 'react'
import type { ActionReturn } from '@/services/actionTypes'
import type { ReactNode } from 'react'

/**
 * What an owner's article editor gives the parts of the article that the submitters around it do
 * not reach: the cover image, whose submitter must stand nearer than that of the sections' images,
 * and the order of the sections, which is dragged.
 */
export const ArticleEditorContext = createContext<{
    aroundCoverImage: (coverImage: ReactNode) => ReactNode,
    reorderSections: (articleId: number, sectionIds: number[]) => Promise<ActionReturn<unknown>>,
        } | null>(null)

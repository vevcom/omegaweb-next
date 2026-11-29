'use client'
import { createContext } from 'react'
import type { PlacedSoftIssue } from './formStore'

/**
 * How a field tells the tab it is on whether it holds an error, and what the soft check found at
 * it, by its path. `soft` is left out for a field the soft check does not read. Null outside every tab.
 */
export const TabContext = createContext<((path: string, state: FieldState) => void) | null>(null)

export type FieldState = { refused: boolean, soft?: PlacedSoftIssue[] }

'use client'
import { createContext } from 'react'

/** How a field tells the tab it is on whether it holds an error, by its path. Null outside every tab. */
export const TabContext = createContext<((path: string, refused: boolean) => void) | null>(null)

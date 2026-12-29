import { createSelection } from '@/services/createSelection'
import type { Bulshit } from '@/prisma-generated-pn-types'

/** What every bulshit is shown to begin with. It is no part of the quote that is stored. */
export const bulshitOpening = 'Ryktes at'

export const bulshitFieldsToExpose = ['id', 'quote', 'timestamp'] as const satisfies (keyof Bulshit)[]
export const bulshitFilterSelection = createSelection([...bulshitFieldsToExpose])

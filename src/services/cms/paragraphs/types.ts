import type { implementSpecialCmsParagraphs } from './implement'

/** The read operation of a service that owns special paragraphs, as the SpecialCmsParagraph component takes it. */
export type ReadSpecialCmsParagraph = ReturnType<typeof implementSpecialCmsParagraphs>['read']

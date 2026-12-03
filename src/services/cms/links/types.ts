import type { implementSpecialCmsLinks } from './implement'

/** The read operation of a service that owns special links, as the SpecialCmsLink component takes it. */
export type ReadSpecialCmsLink = ReturnType<typeof implementSpecialCmsLinks>['read']

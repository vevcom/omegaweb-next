import type { RequireBuilder } from '@/auth/authorizer/Require'
import type { UserGuaranteeOption } from '@/auth/session/Session'

/**
 * The rule an owner gives each operation of its special cms parts. It needs no data, since the parts
 * are the owner's, except the image update's, which `cmsImageAuth.updateRule` makes.
 */
export type SpecialCmsRule = RequireBuilder<Record<never, never>, never, UserGuaranteeOption, UserGuaranteeOption>

import type { RequireBuilder } from '@/auth/authorizer/Require'
import type { UserGuaranteeOption } from '@/auth/session/Session'

/**
 * The authorizer an owner gives each operation of its special cms parts. It needs no data, since the parts
 * are the owner's, except the image update's, which `cmsImageAuth.updateAuthorizer` makes.
 */
export type SpecialCmsAuthorizer = RequireBuilder<Record<never, never>, never, UserGuaranteeOption, UserGuaranteeOption>

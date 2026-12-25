import '@ow-server-only'
import { userAccountKind } from '@/services/auth/accountFlows'
import { companyUserAccountKind } from '@/services/careers/companies/users/auth/accountFlows'
import type { LoginProvider } from '@/auth/nextAuth/sessionToken'
import type { AccountKind } from './implement'

/** The kind of account each login is of, for what the single sign-on asks of it. */
export const accountKinds: Record<LoginProvider, Pick<AccountKind<never>, 'accountIdOf' | 'sessionTokenOf'>> = {
    credentials: userAccountKind,
    feide: userAccountKind,
    'company-credentials': companyUserAccountKind,
}

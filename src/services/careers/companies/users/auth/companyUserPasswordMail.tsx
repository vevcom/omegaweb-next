import '@ow-server-only'
import { implementSystemMail } from '@/services/mail/send/implement'
import { companyUserPasswordExpiration } from '@/services/accountFlows/constants'
import { generateResetPasswordJWT } from '@/services/accountFlows/tokens'
import { CompanyUserPasswordTemplate } from '@/lib/email/templates/companyUserPassword'
import { DomainContext } from '@/lib/sites/context'
import { companyPasswordRoutes } from '@/app/(careers)/career/(company-auth)/company-password/routes'
import { z } from 'zod'
import type { CompanyUserPasswordReason } from '@/lib/email/templates/companyUserPassword'

/** The link is on the auth domain, where the company user is signed in once the password is chosen. */
export const companyUserPasswordMail = implementSystemMail({
    about: z.object({
        id: z.number(),
        email: z.string(),
        firstname: z.string(),
        company: z.object({ name: z.string() }),
        reason: z.custom<CompanyUserPasswordReason>(),
    }),
    compose: ({ id, email, firstname, company, reason }) => {
        const token = generateResetPasswordJWT('companyresetpassword', id, email, companyUserPasswordExpiration)

        return {
            to: email,
            subject: reason === 'FORGOTTEN' ? 'Glemt passord hos Contactor' : 'Velg passord hos Contactor',
            body: <CompanyUserPasswordTemplate
                firstname={firstname}
                companyName={company.name}
                email={email}
                link={DomainContext.authDomainUrl(companyPasswordRoutes.page.query({ token }).href)}
                reason={reason}
            />,
        }
    },
    logLine: ({ id }) => `Failed to send the password link to the new company user ${id}`,
})

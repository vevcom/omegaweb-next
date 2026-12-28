import '@ow-server-only'
import { companyUserPasswordExpiration } from './constants'
import { CompanyUserPasswordTemplate } from '@/lib/email/templates/companyUserPassword'
import { sendMailOperations } from '@/services/mail/send/operations'
import { generateResetPasswordJWT } from '@/services/accountFlows/tokens'
import { DomainContext } from '@/lib/sites/context'
import { companyPasswordRoutes } from '@/app/(careers)/career/(company-auth)/company-password/routes'
import type { CompanyUserPasswordReason } from '@/lib/email/templates/companyUserPassword'

/**
 * Sends a company user the link they choose a password by, on the auth domain, where they are
 * signed in once it is chosen.
 */
export async function sendCompanyUserPasswordMail(companyUser: {
    id: number,
    email: string,
    firstname: string,
    company: { name: string },
}, reason: CompanyUserPasswordReason) {
    const jwt = generateResetPasswordJWT(
        'companyresetpassword', companyUser.id, companyUser.email, companyUserPasswordExpiration
    )
    const link = DomainContext.authDomainUrl(companyPasswordRoutes.page.query({ token: jwt }).href)

    await sendMailOperations.sendSystemMail.internalCall({
        data: {
            to: companyUser.email,
            subject: reason === 'FORGOTTEN' ? 'Glemt passord hos Contactor' : 'Velg passord hos Contactor',
            body: (
                <CompanyUserPasswordTemplate
                    firstname={companyUser.firstname}
                    companyName={companyUser.company.name}
                    email={companyUser.email}
                    link={link}
                    reason={reason}
                />
            ),
        },
    })
}

import '@ow-server-only'
import { implementSystemMail } from '@/services/mail/send/implement'
import { emailValidationExpiration } from '@/services/accountFlows/constants'
import { generateVerifyEmailJWT } from '@/services/accountFlows/tokens'
import { CompanyUserVerifyEmailTemplate } from '@/lib/email/templates/companyUserEmail'
import { DomainContext } from '@/lib/sites/context'
import { companyVerifyEmailRoutes } from '@/app/(careers)/career/(company-auth)/company-verify-email/routes'
import { z } from 'zod'

export const companyUserVerifyEmailMail = implementSystemMail({
    about: z.object({
        companyUser: z.object({ id: z.number(), firstname: z.string() }),
        newEmail: z.string(),
    }),
    compose: ({ companyUser, newEmail }) => {
        const token = generateVerifyEmailJWT('companyverifyemail', companyUser.id, newEmail, emailValidationExpiration)

        return {
            to: newEmail,
            subject: 'Bekreft e-post hos Contactor',
            body: <CompanyUserVerifyEmailTemplate
                firstname={companyUser.firstname}
                link={DomainContext.authDomainUrl(companyVerifyEmailRoutes.page.query({ token }).href)}
            />,
        }
    },
})

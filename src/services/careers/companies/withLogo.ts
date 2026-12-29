import '@ow-server-only'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { prisma as root } from '@/prisma-pn-client-instance'
import { withProcessedFiles } from '@/services/images/subservice/withProcessedFiles'

/** Includes what `CompanyExpanded` holds of a company. */
export const withLogo = prisma8Of(root).orm.public.Company
    .fragment(companies => companies.include('logoImage', logoImage => logoImage.with(withProcessedFiles)))

import '@ow-server-only'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { prisma as root } from '@/prisma-pn-client-instance'
import { withProcessedFiles } from '@/services/images/subservice/withProcessedFiles'

export const withImage = prisma8Of(root).orm.public.CareerTeamPerson
    .fragment(persons => persons.include('image', image => image.with(withProcessedFiles)))

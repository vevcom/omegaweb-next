import '@ow-server-only'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { prisma as root } from '@/prisma-pn-client-instance'

/** Includes what a group is named by, for Prisma 8 as `groupsWithRelationsIncluder` is for Prisma 7. */
export const withNameRelations = prisma8Of(root).orm.public.Group.fragment(groups => groups
    .include('committee', committee => committee.select('name'))
    .include('manualGroup', manualGroup => manualGroup.select('name'))
    .include('class', groupClass => groupClass.select('level'))
    .include('interestGroup', interestGroup => interestGroup.select('name'))
    .include('omegaMembershipGroup', membershipGroup => membershipGroup.select('omegaMembershipLevel'))
    .include('studyProgramme', studyProgramme => studyProgramme.select('name'))
    .include('revueSubGroup', revueSubGroup => revueSubGroup
        .select('id')
        .include('revueGroup', revueGroup => revueGroup.select('name'))))

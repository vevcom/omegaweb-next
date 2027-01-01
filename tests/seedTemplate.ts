import { takeRefused } from './onlyThisMachine'
import { testDomainConfig } from './testDomains'
import seed from '@/prisma/seeder/src/seed'
import { prisma } from '@/prisma-pn-client-instance'
import { DomainContext } from '@/lib/sites/context'

// Run by globalSetup.ts in its own process, as the seeder imports through the path aliases. The
// standard aliases go on the test domains, like everything the tests create.
process.env.NOTIFICATIONS_OFF = 'true'
DomainContext.configure(testDomainConfig)
void seed({ devData: false, logging: false }).then(() => {
    const [refused] = takeRefused()
    if (refused) throw refused
}).finally(() => prisma.$disconnect())

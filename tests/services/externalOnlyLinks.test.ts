import { Require } from '@/auth/authorizer/Require'
import { Session } from '@/auth/session/Session'
import { cmsLinkContract } from '@/cms/links/contract'
import { externalOnly } from '@/cms/links/externalOnly'
import { cmsLinkOperations } from '@/cms/links/operations'
import { DomainConfig } from '@/lib/sites/domainConfig'
import { DomainContext } from '@/lib/sites/context'
import { prisma } from '@/prisma-pn-client-instance'
import { defineContract } from '@/services/serviceContract'
import { testDomainConfig } from 'tests/testDomains'
import { afterAll, beforeAll, beforeEach, expect, test } from '@jest/globals'

const contract = defineContract('testLinkOwner', {
    external: cmsLinkContract.update.implement({ authorizer: Require.nothing() }),
    plain: cmsLinkContract.update.implement({ authorizer: Require.nothing() }),
})
const external = cmsLinkOperations.update.implement(contract.external, {
    ownershipCheck: () => true,
    beforeRun: externalOnly,
})
const plain = cmsLinkOperations.update.implement(contract.plain, { ownershipCheck: () => true })

let linkId: number

beforeAll(() => {
    DomainContext.configure(DomainConfig.parse({
        'omega.ntnu.no': { site: 'OMEGAWEB', main: true, aliases: ['www.omega.ntnu.no'] },
        'contactor.no': { site: 'CAREERS', main: true },
        'revue.localhost:3000': { site: 'REVUE', main: true, protocol: 'http', aliases: ['localhost:3000'] },
        'auth.omega.ntnu.no': { auth: true },
    }))
})
afterAll(() => DomainContext.configure(testDomainConfig))
beforeEach(async () => {
    linkId = (await cmsLinkOperations.create.internalCall({ data: { text: 'Lenke', url: 'https://start.example.com' } })).id
})

const save = (update: typeof external | typeof plain, data: { url?: string, text?: string }) =>
    update({ params: { linkId }, data, session: Session.empty() })
const stored = async () => (await prisma.cmsLink.findUniqueOrThrow({ where: { id: linkId } })).url

const ownAddresses = [
    'https://omega.ntnu.no/events',
    'https://OMEGA.ntnu.no',
    'https://omega.ntnu.no:443/events',
    'https://www.omega.ntnu.no',
    'https://contactor.no/job-ads',
    'https://auth.omega.ntnu.no',
    'https://contactor.no./job-ads',
    'https://www.omega.ntnu.no.',
    'https://auth.omega.ntnu.no./',
    'https://contactor.no:8443/job-ads',
    'https://www.omega.ntnu.no:8443',
    'https://auth.omega.ntnu.no:8443',
    'https://contactor.no.:8443',
    'https://revue.localhost:3000',
    'https://localhost:3000',
]

test.each([
    '/events', './', '//example.com', 'http://example.com', 'mailto:jobb@example.com', 'example.com',
    'https:example.com', 'https://', ['javascript', 'alert(1)'].join(':'), ...ownAddresses,
])('an owner that says external only is refused %s, by the field it is written in', async url => {
    await expect(save(external, { url })).rejects.toMatchObject({ errorCode: 'BAD DATA' })
    expect(await stored()).toBe('https://start.example.com')
})

test('the refusal is a sentence at the address', async () => {
    await expect(save(external, { url: '/events' })).rejects.toMatchObject({
        errors: [{ path: ['url'], message: 'Lenken må være en hel adresse utenfor nettsiden, som begynner med https://' }],
    })
})

test('an owner that says external only takes a whole address, none, and a text alone', async () => {
    await save(external, { url: ' https://jobb.example.com/stilling?id=1 ' })
    expect(await stored()).toBe('https://jobb.example.com/stilling?id=1')
    await save(external, { url: 'https://jobb.example.com.:8443/stilling' })
    expect(await stored()).toBe('https://jobb.example.com.:8443/stilling')
    await save(external, { url: 'https://jobb.example.com/stilling?id=1' })
    await save(external, { text: 'Søk her' })
    expect(await stored()).toBe('https://jobb.example.com/stilling?id=1')
    await save(external, { url: ' ' })
    expect(await stored()).toBe('')
})

test('an owner that says nothing takes what it took', async () => {
    for (const url of ['/events', './', 'http://example.com', 'mailto:jobb@example.com', '', ...ownAddresses]) {
        await save(plain, { url })
        expect(await stored()).toBe(url)
    }
    await expect(save(plain, { url: ['javascript', 'alert(1)'].join(':') })).rejects.toMatchObject({ errorCode: 'BAD DATA' })
})

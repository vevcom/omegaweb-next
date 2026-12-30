import { omegaAuthPages } from '@/app/(omegaweb)/(auth)/config'
import { careersAuthPages } from '@/app/(careers)/career/(auth)/config'
import { revueAuthPages } from '@/app/(revue)/revue/(static-theme)/(auth)/config'
import { appHref } from '@/lib/sites/href'
import { Session } from '@/auth/session/Session'
import { DomainContext } from '@/lib/sites/context'
import { insertTestUser } from 'tests/users'
import { testSession } from 'tests/utils'
import { beforeAll, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { AnySession } from '@/auth/session/Session'
import type { AuthPages } from '@/pageKits/auth/config'
import type { UserFiltered } from '@/services/users/types'

const mockRequest: { session: AnySession } = { session: Session.empty() }

// The form is imported after the mocks.
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({ loading: false, session: mockRequest.session }),
}))
jest.mock('../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: jest.fn(), push: jest.fn() }),
}))
jest.mock('../../src/hooks/useDomainContext', () => ({
    __esModule: true,
    default: () => DomainContext.fromBrowser('omega.ntnu.no', '/register'),
}))
const loading = import('@/pageKits/auth/components/RegistrationForm')

let user: UserFiltered

beforeAll(async () => {
    user = await insertTestUser('registrationform', { mobile: '12345678', relationshipStatus: 'TAKEN' })
    mockRequest.session = testSession({ user })
})

test('every site asks the phone number, and the career site alone does not ask the relationship status', async () => {
    const asked = async (pages: AuthPages) => {
        const html = await rendered(pages)
        return [html.includes('Mobilnummer'), html.includes('Sivilstatus')]
    }
    await expect(asked(omegaAuthPages)).resolves.toEqual([true, true])
    await expect(asked(revueAuthPages)).resolves.toEqual([true, true])
    await expect(asked(careersAuthPages)).resolves.toEqual([true, false])
})

test('the form starts from the stored values, so that sending it untouched keeps it', async () => {
    const html = await rendered(omegaAuthPages)
    expect(html).toContain('value="12345678"')
    expect(html).toMatch(/<option[^>]*selected=""[^>]*>I et forhold</)
})

async function rendered(pages: AuthPages) {
    const { default: RegistrationForm } = await loading
    return renderToStaticMarkup(
        <RegistrationForm pages={pages} userData={user} callbackUrl={appHref('/users/me')} />
    )
}

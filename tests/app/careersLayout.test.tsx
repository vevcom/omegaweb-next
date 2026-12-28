import './siteRouter'
import './requestHeaders'
import { careersFrontpageServerCapabilities } from '@/capabilities/careers/frontpage/serverCapabilities'
import EditModeProvider from '@/contexts/EditMode'
import PopUpProvider from '@/contexts/PopUp'
import { DomainContext } from '@/lib/sites/context'
import { Session } from '@/auth/session/Session'
import { ServiceError } from '@/services/error'
import { ownedSocialIcons } from '@/services/socialIcons/ownedSocialIcons'
import { afterEach, expect, jest, test } from '@jest/globals'
import { prerender } from 'react-dom/static'

// The session of the browser and the page it is on are read from what a page has around it, so each is given by a
// mock. The layout is imported after the mocks.
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({ loading: false, session: Session.empty() }),
}))
jest.mock('../../src/hooks/useDomainContext', () => ({
    __esModule: true,
    default: () => DomainContext.fromBrowser('contactor.no', '/'),
}))
jest.mock('../../src/app/_components/SocialIcons/SocialIconsEditor', () => ({
    __esModule: true,
    default: () => 'the editor of the icons',
}))
const loading = import('@/app/(careers)/layout')

afterEach(() => {
    jest.restoreAllMocks()
})

test('the career footer has no editor of its icons when their read fails, which would save blanks over them', async () => {
    const linkedin = 'company/contactor-ntnu'
    const read = jest.spyOn(careersFrontpageServerCapabilities.socialIcons, 'read')

    read.mockResolvedValue(ownedSocialIcons({ ...ownedSocialIcons(null).inputs, linkedin }))
    const shown = await careersLayout()
    expect(shown).toContain(`href="https://www.linkedin.com/${linkedin}"`)
    expect(shown).toContain('the editor of the icons')

    read.mockRejectedValue(new ServiceError('SERVER ERROR', 'Databasen svarte ikke'))
    const withoutIcons = await careersLayout()
    expect(withoutIcons).toContain('what the page shows')
    expect(withoutIcons).not.toContain('the editor of the icons')
})

async function careersLayout() {
    const { default: layout } = await loading
    const rendered = await layout({ children: 'what the page shows', params: Promise.resolve({}) })
    const { prelude } = await prerender(<EditModeProvider><PopUpProvider>{rendered}</PopUpProvider></EditModeProvider>)
    return new Response(prelude).text()
}

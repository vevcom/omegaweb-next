import { Session } from '@/auth/session/Session'
import { beforeEach, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Confirmation } from '@/components/UI/ConfirmedSubmit'

let mockAsked: (Confirmation | undefined)[] = []

// The session and the router are read from providers a page has, and the question is shown only once its button is
// pressed, so the button's is taken as it is rendered. The form is imported after the mocks, since an import at the
// top is run before them.
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({
        loading: false,
        session: Session.fromJsObject({ user: null, permissions: ['APPLICATION_ADMIN'], memberships: [] }),
    }),
}))
jest.mock('../../src/hooks/useSiteRouter', () => ({ __esModule: true, default: () => ({}) }))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => ({ path: '/' }) }))
jest.mock('../../src/app/_components/UI/SubmitButton', () => ({
    __esModule: true,
    default: ({ confirmation }: { confirmation?: Confirmation }) => {
        mockAsked.push(confirmation)
        return null
    },
}))
const loading = Promise.all([
    import('@/app/(omegaweb)/applications/ApplicationSubmitters'),
    import('@/components/Form/Form'),
    import('@/components/Submitter/Submitter'),
])

const participating = [
    { committeeId: 1, name: 'Vevkom', applicationCount: 12 },
    { committeeId: 2, name: 'Harcom', applicationCount: 1 },
    { committeeId: 3, name: 'Arrkom', applicationCount: 0 },
]
const warning = 'Fjerner du en komité, slettes alle søknadene til komitéen!'

beforeEach(() => {
    mockAsked = []
})

test('a period saved with every committee it has, or one more, is not asked about', async () => {
    expect(await formHolding([1, 2, 3])).not.toContain(warning)
    expect(await formHolding([1, 2, 3, 4])).not.toContain(warning)

    expect(mockAsked.map(asked => asked?.confirm)).toEqual([false, false])
})

test('a committee taken out of a period is asked about, with the number of applications that go', async () => {
    expect(await formHolding([2, 3])).toContain(warning)
    await formHolding([1, 4])

    expect(mockAsked).toEqual([{
        confirm: true,
        text: 'Er du sikker på at du vil fjerne Vevkom (12 søknader) fra søknadsperioden? '
            + 'Alle søknadene dit slettes, sammen med komitéens tekst og video for perioden. Dette kan ikke angres!',
    }, {
        confirm: true,
        text: 'Er du sikker på at du vil fjerne Harcom (1 søknad) og Arrkom (ingen søknader) fra søknadsperioden? '
            + 'Alle søknadene dit slettes, sammen med komitéenes tekster og videoer for perioden. Dette kan ikke angres!',
    }])
})

/** The form of the period as it is while those committees are ticked. */
async function formHolding(participatingCommitteeIds: number[]) {
    const [{ UpdateApplicationPeriodSubmitter }, { Form }, { Submitter }] = await loading
    return renderToStaticMarkup(<Form.Form
        submitter={Submitter.bind(UpdateApplicationPeriodSubmitter, { params: { name: 'Høst' } })}
        submitButton={false}
        defaultValues={{ participatingCommitteeIds }}
        props={{ committees: [], participating }}
    />)
}

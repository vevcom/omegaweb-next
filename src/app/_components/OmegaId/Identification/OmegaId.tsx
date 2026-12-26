import OmegaIdElement from './OmegaIdElement'
import ActionErrorMessage from '@/components/ActionErrorMessage/ActionErrorMessage'
import { generateOmegaIdAction } from '@/capabilities/omegaid/actions'
import { RenderCacheServerSession } from '@/auth/session/RenderCacheServerSession'

/**
 * Warining: this is a component meant for the server side
 */
export default async function OmegaId() {
    const user = (await RenderCacheServerSession.fromNextAuth()).user
    if (!user) {
        return <p>Kunne ikke laste Omega-ID</p>
    }

    const results = await generateOmegaIdAction({ params: { userId: user.id } })

    if (!results.success) {
        return <p><ActionErrorMessage failed={results} /></p>
    }

    return <OmegaIdElement userId={user.id} token={results.data} />
}

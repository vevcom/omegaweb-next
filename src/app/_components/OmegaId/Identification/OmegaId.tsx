import OmegaIdElement from './OmegaIdElement'
import { texts } from './texts'
import ActionErrorMessage from '@/components/ActionErrorMessage/ActionErrorMessage'
import PickedText from '@/components/UI/PickedText'
import { generateOmegaIdAction } from '@/capabilities/omegaid/actions'
import { RenderCacheServerSession } from '@/auth/session/RenderCacheServerSession'

/**
 * Warining: this is a component meant for the server side
 */
export default async function OmegaId() {
    const user = (await RenderCacheServerSession.fromNextAuth()).user
    if (!user) {
        return <p><PickedText>{texts.notLoaded}</PickedText></p>
    }

    const results = await generateOmegaIdAction({ params: { userId: user.id } })

    if (!results.success) {
        return <p><ActionErrorMessage failed={results} /></p>
    }

    return <OmegaIdElement userId={user.id} token={results.data} />
}

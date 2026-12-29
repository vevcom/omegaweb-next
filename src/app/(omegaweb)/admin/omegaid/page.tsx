import OmegaIdContainer from './OmegaIdContainer'
import { omegaIdServerCapabilities } from '@/capabilities/omegaid/serverCapabilities'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async () => omegaIdServerCapabilities.readPublicKey({}),
    metadata: () => ({ title: 'Omega-ID' }),
    render: ({ data: publicKey }) => <OmegaIdContainer publicKey={publicKey} />,
})

export default page
export { generateMetadata }

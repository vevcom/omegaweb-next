import RegisterAdmissiontrial from './RegisterAdmissiontrial'
import { admissionDisplayNames } from '@/services/admission/constants'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import GroupsProvider from '@/contexts/Groups'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { runCapability } from '@/auth/authorizer/capabilities'
import { groupServerCapabilities } from '@/capabilities/groups/serverCapabilities'
import { omegaIdServerCapabilities } from '@/capabilities/omegaid/serverCapabilities'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    route: adminRoutes.admissions.admission,
    operation: async ({ params, session }) => {
        const searchesUsers = runCapability(session, { capability: userCapabilities.readPage }).authorized
        const [publicKey, groups] = await Promise.all([
            omegaIdServerCapabilities.readPublicKey({}),
            searchesUsers
                ? groupServerCapabilities.readExpandedOfAllTypes({})
                : null,
        ])
        return { admission: params.admission, publicKey, groups }
    },
    metadata: (data) => ({ title: `Registrer opptak for ${admissionDisplayNames[data.admission]}` }),
    render: ({ data, session }) => (
        <PageWrapper>
            <GroupsProvider groups={data.groups}>
                <RegisterAdmissiontrial
                    admission={data.admission}
                    registrarId={session.user?.id}
                    omegaIdPublicKey={data.publicKey}
                />
            </GroupsProvider>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }

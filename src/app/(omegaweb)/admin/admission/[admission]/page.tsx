import { texts } from './texts'
import RegisterAdmissiontrial from './RegisterAdmissiontrial'
import { admissionDisplayNames, allAdmissions } from '@/services/admission/constants'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import GroupsProvider from '@/contexts/Groups'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { runCapability } from '@/auth/authorizer/capabilities'
import { groupServerCapabilities } from '@/capabilities/groups/serverCapabilities'
import { omegaIdServerCapabilities } from '@/capabilities/omegaid/serverCapabilities'
import { serverPage } from '@/app/ServerPage'
import { notFound } from 'next/navigation'
import type { PageOperationArgs } from '@/app/ServerPage'
import type { Admission as AdmissionType } from '@/prisma-generated-pn-types'

const { page, generateMetadata } = serverPage({
    operation: async ({ params, session }: PageOperationArgs<{ admission: AdmissionType }>) => {
        if (!allAdmissions.includes(params.admission)) {
            notFound()
        }

        const searchesUsers = runCapability(session, { capability: userCapabilities.readPage }).authorized
        const [publicKey, groups] = await Promise.all([
            omegaIdServerCapabilities.readPublicKey({}),
            searchesUsers
                ? groupServerCapabilities.readExpandedOfAllTypes({})
                : null,
        ])
        return { admission: params.admission, publicKey, groups }
    },
    metadata: (data) => ({ title: texts.registerFor(admissionDisplayNames[data.admission]) }),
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

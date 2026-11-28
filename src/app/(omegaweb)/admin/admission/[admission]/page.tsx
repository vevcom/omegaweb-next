import RegisterAdmissiontrial from './RegisterAdmissiontrial'
import { admissionDisplayNames, allAdmissions } from '@/services/admission/constants'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { UserPagingProvider } from '@/contexts/paging/UserPaging'
import GroupsProvider from '@/contexts/Groups'
import { readExpandedOfAllTypes } from '@/services/groups/readExpandedOfAllTypes'
import { omegaIdOperations } from '@/services/omegaid/operations'
import { userAuth } from '@/services/users/auth'
import { serverPage } from '@/app/ServerPage'
import { notFound } from 'next/navigation'
import type { PageOperationArgs } from '@/app/ServerPage'
import type { Admission as AdmissionType } from '@/prisma-generated-pn-types'

const { page, generateMetadata } = serverPage({
    operation: async ({ params, session }: PageOperationArgs<{ admission: AdmissionType }>) => {
        if (!allAdmissions.includes(params.admission)) {
            notFound()
        }

        const [publicKey, groups] = await Promise.all([
            omegaIdOperations.readPublicKey({}),
            userAuth.readPage.auth(session).authorized ? readExpandedOfAllTypes({}) : null,
        ])
        return { admission: params.admission, publicKey, groups }
    },
    metadata: (data) => ({ title: `Registrer opptak for ${admissionDisplayNames[data.admission]}` }),
    render: ({ data }) => (
        <PageWrapper>
            <UserPagingProvider
                startPage={{ page: 0, pageSize: 50 }}
                serverRenderedData={[]}
                details={{ partOfName: '', groups: [] }}
            >
                <GroupsProvider groups={data.groups}>
                    <RegisterAdmissiontrial
                        admission={data.admission}
                        omegaIdPublicKey={data.publicKey}
                    />
                </GroupsProvider>
            </UserPagingProvider>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }

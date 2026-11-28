import MembershipStatusUserSearch from './MembershipStatusUserSearch'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { admissionDisplayNames, allAdmissions } from '@/services/admission/constants'
import { UserPagingProvider } from '@/contexts/paging/UserPaging'
import WithGroups from '@/components/Group/WithGroups'
import Skeleton from '@/components/UI/Skeleton'
import { userAuth } from '@/services/users/auth'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import { serverPage } from '@/app/ServerPage'
import SiteLink from '@/components/SiteLink/SiteLink'
import { appHref } from '@/lib/sites/href'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faChevronRight, faScroll } from '@fortawesome/free-solid-svg-icons'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: ({ session }: PageOperationArgs) => authorizeAdminPage('admission', session),
    capabilities: () => ({
        canSearchUsers: userAuth.readPage,
    }),
    metadata: () => ({ title: 'Opptak' }),
    render: ({ capabilities }) => (
        <PageWrapper>
            <div className="flex flex-col gap-4">
                <section className="[&_h2]:m-0">
                    <h2 className="text-base-content">Registrer opptaksprøve</h2>
                    <p className="mx-0 my-2 text-base-content/80">
                        Velg prøven som skal registreres, og les av Omega-ID eller søk opp soellen.
                    </p>
                    <div className="flex flex-row flex-wrap gap-2">
                        {allAdmissions.map(admission => (
                            <SiteLink
                                key={admission}
                                href={appHref(`/admin/admission/${admission}`)}
                                className="
                                    flex items-center gap-2 flex-[1_1_14rem]
                                    max-mobile:basis-full
                                    p-(--card-padding) rounded-round bg-base-200 text-base-content
                                    transition-[background-color] duration-300
                                    hover:bg-base-300 hover:text-base-content
                                "
                            >
                                <FontAwesomeIcon icon={faScroll} className="text-base-content text-xl" />
                                <span className="flex-1 font-light">{admissionDisplayNames[admission]}</span>
                                <FontAwesomeIcon icon={faChevronRight} className="text-base-content/80" />
                            </SiteLink>
                        ))}
                    </div>
                </section>

                <section className="[&_h2]:m-0">
                    <h2 className="text-base-content">Medlemsstatus</h2>
                    <p className="mx-0 my-2 text-base-content/80">
                        Søk opp en bruker for å se hvilke prøver de har tatt, og for å endre medlemskapet deres.
                    </p>
                    {capabilities.canSearchUsers.authorized ? (
                        <UserPagingProvider
                            startPage={{ page: 0, pageSize: 50 }}
                            serverRenderedData={[]}
                            details={{ partOfName: '', groups: [] }}
                        >
                            <WithGroups fallback={<Skeleton className="h-80 w-full" />}>
                                <MembershipStatusUserSearch />
                            </WithGroups>
                        </UserPagingProvider>
                    ) : (
                        <p className="mx-0 my-2 text-base-content/80">
                            Du mangler tilgangen «Les bruker», og kan derfor ikke søke opp brukere her.
                        </p>
                    )}
                </section>
            </div>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }

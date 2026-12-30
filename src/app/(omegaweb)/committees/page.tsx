import CommitteeCard from '@/components/Committee/CommitteeCard/CommitteeCard'
import { committeeServerCapabilities } from '@/capabilities/groups/committees/serverCapabilities'
import HeaderRow from '@/components/HeaderItems/HeaderRow'
import { serverPage } from '@/app/ServerPage'
import { committeeRoutes } from '@/app/(omegaweb)/committees/routes'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faMagnifyingGlass } from '@fortawesome/free-solid-svg-icons'

const { page, generateMetadata } = serverPage({
    route: committeeRoutes.list,
    operation: async ({ searchParams }) => {
        const search = searchParams.search ?? ''
        return {
            search,
            committees: (await committeeServerCapabilities.search({ params: { query: search } })).rows,
        }
    },
    metadata: () => ({ title: 'Komitéer' }),
    render: ({ data: { search, committees } }) => {
        // A pensioned committee is part of Omega's history rather than of it now, so it is listed
        // below the ones that still run rather than mixed in among them.
        const active = committees.filter(committee => !committee.group.pensioned)
        const pensioned = committees.filter(committee => committee.group.pensioned)

        const committeeCards = (toShow: typeof committees) => (
            <div className="
                grid grid-cols-[repeat(auto-fill,minmax(320px,1fr))] gap-2 overflow-visible
                max-mobile:grid-cols-1
            ">
                {toShow.map(committee => (
                    <CommitteeCard
                        key={committee.id}
                        title={committee.name}
                        href={committeeRoutes.committee(committee).href}
                        image={committee.logoImage}
                    />
                ))}
            </div>
        )

        return (
            <div className="w-full h-full text-base-content self-start">
                <div className="mb-2 p-4 bg-base-100 rounded-round">
                    <HeaderRow search={{ value: search, label: 'Søk etter komité' }} />
                </div>
                {
                    committees.length ? (
                        <>
                            {committeeCards(active)}
                            {pensioned.length > 0 && (
                                <>
                                    <h2 className="mt-8 text-base-content/80">Pensjonerte</h2>
                                    {committeeCards(pensioned)}
                                </>
                            )}
                        </>
                    ) : (
                        <div className="flex flex-col items-center gap-3 mt-12 text-base-content/80">
                            <FontAwesomeIcon icon={faMagnifyingGlass} className="text-4xl" />
                            <i>{search ? 'Ingen komitéer matcher søket' : 'Ingen komitéer å vise'}</i>
                        </div>
                    )
                }
            </div>
        )
    },
})

export default page
export { generateMetadata }

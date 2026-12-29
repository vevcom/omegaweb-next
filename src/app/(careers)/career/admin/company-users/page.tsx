import { careerAdminNavDef } from '@/app/(careers)/career/admin/careerAdminNavDef'
import { careerLinks } from '@/app/(careers)/links'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import SiteLink from '@/components/SiteLink/SiteLink'
import { companyUserServerCapabilities } from '@/capabilities/careers/companies/users/serverCapabilities'
import { companyUserSearchLimit, companyUserSearchMinLength } from '@/services/careers/companies/users/constants'
import { careerAdminRoutes } from '@/app/(careers)/career/admin/routes'
import { serverPage } from '@/app/ServerPage'
import { companyUserLib } from '@/services/careers/companies/users/lib'

/** The search for a company user when the company is not known. */
const { page, generateMetadata } = serverPage({
    route: careerAdminRoutes.companyUsers,
    operation: async ({ session, searchParams }) => {
        await careerAdminNavDef.authorize('companyUsers', session)
        const search = searchParams.search?.trim() ?? ''
        // Null when there is too little to search for, which is no error while someone types.
        const companyUsers = search.length < companyUserSearchMinLength
            ? null
            : await companyUserServerCapabilities.searchAcrossCompanies({ params: { query: search } })
        return { search, companyUsers }
    },
    metadata: () => ({ title: 'Bedriftsbrukere' }),
    render: ({ data: { search, companyUsers } }) => (
        <PageWrapper search={{ value: search, label: 'Søk etter navn eller e-post' }}>
            {companyUsers === null && (
                <p className="text-base-content/80">
                    Skriv minst {companyUserSearchMinLength} tegn av navnet eller e-posten til en bedriftsbruker.
                </p>
            )}
            {companyUsers?.length === 0 && (
                <p className="text-base-content/80">Ingen bedriftsbrukere matcher søket.</p>
            )}
            {companyUsers !== null && companyUsers.length > 0 && (
                <ul className="flex flex-col gap-2 m-0 p-0 list-none">
                    {companyUsers.map(companyUser => (
                        <li key={companyUser.id} className="
                            flex flex-wrap items-center gap-x-6 gap-y-1 p-4 rounded-(--rounding) bg-base-200
                        ">
                            <div className="flex-1 min-w-[min(14rem,100%)]">
                                <SiteLink
                                    href={careerLinks.companyUser(companyUser.company, companyUser)}
                                    className="font-semibold text-careers-navy"
                                >
                                    {companyUserLib.fullName(companyUser)}
                                </SiteLink>
                                <p className="m-0 text-s text-base-content/80 wrap-anywhere">{companyUser.email}</p>
                            </div>
                            <p className="m-0 text-s wrap-anywhere">{companyUser.company.name}</p>
                            <p className="m-0 text-s text-base-content/80">
                                {companyUser.admin ? 'Administrator' : 'Bruker'}
                            </p>
                            {!companyUser.active && (
                                <p className="m-0 text-s font-semibold text-warning">Deaktivert</p>
                            )}
                        </li>
                    ))}
                </ul>
            )}
            {companyUsers?.length === companyUserSearchLimit && (
                <p className="mt-4 text-s text-base-content/80">
                    Søket viser høyst {companyUserSearchLimit} brukere. Skriv mer for å finne færre.
                </p>
            )}
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }

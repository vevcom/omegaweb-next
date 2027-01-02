'use client'
import SelectCompany from './SelectCompany'
import SponsorBadge from './SponsorBadge'
import CompanySettings from './CompanySettings'
import {
    DestroyCompanySubmitter,
    UpdateCompanyLogoSubmitter,
    UpdateCompanySponsorTierSubmitter,
    UpdateCompanySubmitter,
} from './CompanySubmitters'
import { SettingsHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import Image from '@/components/Image/Image'
import SiteLink from '@/components/SiteLink/SiteLink'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { companyRoutes } from '@/app/(careers)/career/companies/routes'
import { CompanySelectionContext } from '@/contexts/CompanySelection'
import { useContext } from 'react'
import type { CompanySponsorTier } from '@/prisma-generated-pn-types'
import type { CompanyExpanded } from '@/services/careers/companies/types'

const sponsorTierClass = {
    MAIN: `
        border-[color-mix(in_srgb,var(--color-warning),transparent_50%)]
        bg-[color-mix(in_srgb,var(--color-warning),var(--color-base-200)_94%)]
        hover:bg-[color-mix(in_srgb,var(--color-warning),var(--color-base-300)_94%)]
    `,
    SPONSOR: `
        border-[color-mix(in_srgb,var(--color-info),transparent_65%)] bg-base-200
        hover:bg-base-300
    `,
    NONE: `
        border-transparent bg-base-200
        hover:bg-base-300
    `,
} satisfies Record<CompanySponsorTier, string>

/** A square logo fills its card, which `CompanyList` makes the wider the fewer of them fit beside each other. */
const squareLogoSizes = '(max-width: 400px) 300px, (max-width: 900px) 400px, 300px'

type PropTypes = {
    company: CompanyExpanded,
    disableEdit?: boolean,
    logoWidth?: number,
    squareLogo?: boolean
}

/**
 *
 * @param company - The company to display
 * @param disableEdit - If the edit buttons should be disabled even if the user has the rights
 * @param logoWidth - The width of the logo
 * @param squareLogo - If the logo should be square (contained in center of square frame)
 * @returns
 */
export default function Company({
    company,
    disableEdit = false,
    logoWidth = 300,
    squareLogo = true,
}: PropTypes) {
    const authorizerData = { companyId: company.id }
    const details = <Details company={company} showSettings={false} />
    return (
        <div className={`
            relative flex flex-col h-full p-2 border rounded-round transition-[background-color,border-color] duration-300
            has-[>button:focus-visible]:outline-2 has-[>button:focus-visible]:outline-primary
            has-[>button:focus-visible]:-outline-offset-2
            ${sponsorTierClass[company.sponsorTier]}
        `}>
            <div className="relative mb-2">
                <div className={`
                    overflow-hidden flex items-center justify-center bg-base-100 rounded-inner [--image-width:100%]
                    tone-light:[&_img]:invert tone-light:[&_img]:hue-rotate-180
                    ${squareLogo ? `
                        aspect-square
                        [&_div]:size-full
                        [&_img]:size-full [&_img]:object-contain
                    ` : ''}
                `}>
                    {company.logoImage ? (
                        <Image
                            image={company.logoImage}
                            alt={company.name}
                            width={logoWidth}
                            sizes={squareLogo ? squareLogoSizes : undefined}
                            hideCredit
                            hideCopyRight
                            disableLinkingToLicense
                        />
                    ) : (
                        <span className="p-4 text-l font-medium text-center text-base-content/80">{company.name}</span>
                    )}
                </div>
                <SponsorBadge sponsorTier={company.sponsorTier} iconOnly className="
                    absolute top-2 left-2 max-w-[calc(100%-4*var(--gap))] z-1
                " />
            </div>
            {disableEdit ? details : (
                <Form.Allowed
                    anyOf={[
                        Submitter.bind(UpdateCompanySubmitter, { authorizerData }),
                        Submitter.bind(UpdateCompanyLogoSubmitter, { authorizerData }),
                        UpdateCompanySponsorTierSubmitter,
                        DestroyCompanySubmitter,
                    ]}
                    fallback={details}
                >
                    <Details company={company} showSettings />
                </Form.Allowed>
            )}
            <SelectCompany company={company} />
        </div>
    )
}

function Details({ company, showSettings }: { company: CompanyExpanded, showSettings: boolean }) {
    // A card to pick is clicked to pick it, and the forms it is picked for keep nothing on leaving the page.
    const selectable = useContext(CompanySelectionContext) !== null
    return (
        <div className={`
            mx-2 pb-2 relative flex-1
            [&_h2]:text-l [&_h2]:truncate
            [&_p]:text-base-content/80
            ${showSettings ? 'pr-10' : ''}
        `}>
            <h2>
                {selectable ? company.name : (
                    <SiteLink to={companyRoutes.company(company)} className="relative z-1 text-inherit">
                        {company.name}
                    </SiteLink>
                )}
            </h2>
            <p>{company.description}</p>
            {
                showSettings ? (
                    <SettingsHeaderItemPopUp
                        showButtonClass="text-base-content absolute top-0 right-0 z-2"
                        popUpKey={`Edit ${company.id}`}
                        ariaLabel={`Innstillinger for ${company.name}`}
                    >
                        <CompanySettings company={company} closePopUpOnSuccess={`Edit ${company.id}`} />
                    </SettingsHeaderItemPopUp>
                ) : <></>
            }
        </div>
    )
}

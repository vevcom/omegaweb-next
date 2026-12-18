'use client'
import {
    DestroyOmbulSubmitter,
    UpdateOmbulCoverImageField,
    UpdateOmbulCoverImageSubmitter,
    UpdateOmbulField,
    UpdateOmbulFileField,
    UpdateOmbulFileSubmitter,
    UpdateOmbulSubmitter,
} from '@/app/(omegaweb)/ombul/ombulSubmitters'
import Image from '@/components/Image/Image'
import { licenseOptions } from '@/components/LicenseChooser/licenseOptions'
import { ombulCapabilities } from '@/capabilities/ombul/capabilities'
import useEditMode from '@/hooks/useEditMode'
import { appHref } from '@/lib/sites/href'
import type { License } from '@/prisma-generated-pn-types'
import type { ExpandedOmbul } from '@/services/ombul/types'

type PropTypes = {
    ombul: ExpandedOmbul
    licenses: License[]
}

/**
 * The admin panel for the ombul to change cover image and update year, number, description and file.
 * The component is only shown if editmode is enabled.
 * @param ombul - The obul (expanded) to be edited
 * @param licenses - What the cover's license is picked from
 */
export default function OmbulAdmin({ ombul, licenses }: PropTypes) {
    const canUpdate = useEditMode({ capability: ombulCapabilities.update })
    const canUpdateCover = useEditMode({ capability: ombulCapabilities.updateCoverImage })
    const canUpdateFile = useEditMode({ capability: ombulCapabilities.updateFile })
    const canDestroy = useEditMode({ capability: ombulCapabilities.destroy })
    const ombulsHref = appHref('/ombul')

    if (!canUpdate && !canUpdateFile && !canDestroy && !canUpdateCover) return null

    return (
        <div className="
            mt-8 p-6 border border-base-300 rounded-round flex flex-row flex-wrap items-start gap-8
            [&>h2]:flex-[1_1_100%] [&>h2]:text-m [&>h2]:font-medium [&>h2]:text-base-content/80 [&>h2]:uppercase
            [&>h2]:tracking-[0.08em]
        ">
            <h2>Administrasjon</h2>
            <div className="
                flex-[0_1_auto]
                [&>*:not(:last-child)]:border-b [&>*:not(:last-child)]:border-base-300 [&>*:not(:last-child)]:pb-6
                [&>*:not(:last-child)]:mb-6
            ">
                {
                    canUpdate && (
                        <UpdateOmbulSubmitter
                            params={{ id: ombul.id }}
                            defaultValues={{
                                year: ombul.year,
                                issueNumber: ombul.issueNumber,
                                description: ombul.description ?? '',
                            }}
                            refreshOnSuccess
                            navigateWith={ombulsHref}
                            submitText="Oppdater"
                        >
                            <UpdateOmbulField kind="number" name="year" label="År" required />
                            <UpdateOmbulField kind="number" name="issueNumber" label="Nummer" />
                            <UpdateOmbulField kind="text" name="description" label="Beskrivelse" />
                        </UpdateOmbulSubmitter>
                    )
                }
                {
                    canUpdateFile && (
                        <UpdateOmbulFileSubmitter
                            params={{ id: ombul.id }}
                            refreshOnSuccess
                            navigateWith={ombulsHref}
                            submitText="Oppdater fil"
                        >
                            <UpdateOmbulFileField kind="file" name="ombulFile" label="Ombul-fil" />
                        </UpdateOmbulFileSubmitter>
                    )
                }
                {
                    canDestroy && (
                        <DestroyOmbulSubmitter
                            params={{ id: ombul.id }}
                            navigateWith={ombulsHref}
                            submitText="Slett"
                            submitColor="error"
                            confirmation={{
                                confirm: true,
                                text: 'Er du sikker på at du vil slette ombulen? Dette kan ikke angres.',
                            }}
                        />
                    )
                }
            </div>
            <div>
                {
                    canUpdateCover && (
                        <div className="
                            flex flex-wrap items-start gap-4
                            [&>*:first-child]:rounded-round [&>*:first-child]:overflow-hidden
                        ">
                            <Image image={ombul.coverImage} width={200} />
                            <UpdateOmbulCoverImageSubmitter
                                params={{ ombulId: ombul.id }}
                                defaultValues={{ imageLicenseId: null }}
                                title="Endre forsidebilde"
                                submitText="Last opp"
                                refreshOnSuccess
                            >
                                <UpdateOmbulCoverImageField kind="string" name="imageName" label="Navn" />
                                <UpdateOmbulCoverImageField kind="string" name="imageAlt" label="Alternativ tekst" />
                                <UpdateOmbulCoverImageField kind="string" name="imageCredit" label="Kreditert" />
                                <UpdateOmbulCoverImageField
                                    kind="select"
                                    name="imageLicenseId"
                                    label="Lisens"
                                    options={licenseOptions(licenses)}
                                />
                                <UpdateOmbulCoverImageField kind="file" name="imageFile" label="Fil" />
                            </UpdateOmbulCoverImageSubmitter>
                        </div>
                    )
                }
            </div>
        </div>
    )
}

import { committeeCardBodyClassName, committeeCardClassName } from './committeeCardClassNames'
import {
    CommitteeParticipationParagraphSubmitter,
    CommitteeParticipationVideoLinkSubmitter,
} from './committeeParticipationCmsSubmitters'
import PrioritizedCommittees from './PrioritizedCommittees'
import ButtonLink from '@/components/UI/ButtonLink'
import { buttonClassName } from '@/components/UI/buttonClassName'
import { default as DateComponent } from '@/components/Date/Date'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import CountDown from '@/components/CountDown/CountDown'
import BackdropImage from '@/components/BackdropImage/BackdropImage'
import CmsParagraph from '@/components/Cms/CmsParagraph/CmsParagraph'
import { ParagraphEditor } from '@/components/Cms/CmsParagraph/DeclaredParagraphEditor'
import CmsLink from '@/components/Cms/CmsLink/CmsLink'
import PopUp from '@/components/PopUp/PopUp'
import { SettingsHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import CreateUpdateApplicationPeriodForm from '@/app/(omegaweb)/applications/CreateUpdateApplicationPeriodForm'
import {
    CreateApplicationField,
    CreateApplicationSubmitter,
    DestroyApplicationPeriodSubmitter,
    DestroyApplicationSubmitter,
    RemoveAllApplicationTextsSubmitter,
    UpdateApplicationField,
    UpdateApplicationSubmitter,
} from '@/app/(omegaweb)/applications/applicationSubmitters'
import { applicationOperations } from '@/services/applications/operations'
import { committeeOperations } from '@/services/groups/committees/operations'
import { applicationPeriodOperations } from '@/services/applications/periods/operations'
import { videoLinkIsSet } from '@/services/applications/committeeParticipation/constants'
import { committeeParticipationCapabilities } from '@/capabilities/applications/committeeParticipation/capabilities'
import { applicationPeriodCapabilities } from '@/capabilities/applications/periods/capabilities'
import { applicationCapabilities } from '@/capabilities/applications/capabilities'
import { runCapabilities } from '@/auth/authorizer/capabilities'
import { serverPage } from '@/app/ServerPage'
import SiteLink from '@/components/SiteLink/SiteLink'
import { appHref } from '@/lib/sites/href'
import type { PageOperationArgs, ServerPageSession } from '@/app/ServerPage'

const periodDateItemClassName = `
    bg-base-200 rounded-inner p-3 flex items-center gap-[0.5em] text-base-content
    [&>b]:text-primary [&>b]:font-medium [&>b]:whitespace-nowrap
`

export type PropTypes = {
    params: Promise<{
        periodName: string
    }>
}

const { page, generateMetadata } = serverPage({
    operation: async ({ params, session }: PageOperationArgs<{ periodName: string }>) => {
        const userId = session.user?.id
        const period = await applicationPeriodOperations.read({
            params: { name: decodeURIComponent(params.periodName) },
        })
        const [applications, committees] = await Promise.all([
            userId
                ? applicationOperations.readForUser({ params: { userId, periodId: period.id } })
                : [],
            committeeOperations.readAll({}),
        ])
        return { period, applications, committees }
    },
    capabilities: (data, session) => ({
        canUpdatePeriod: { capability: applicationPeriodCapabilities.update },
        canRemoveAllApplicationTexts: { capability: applicationPeriodCapabilities.removeAllApplicationTexts },
        canDestroyPeriod: { capability: applicationPeriodCapabilities.destroy },
        canCreateApplication: {
            capability: applicationCapabilities.create,
            authorizerData: session.user ? { userId: session.user.id } : null,
        },
        canUpdateApplication: {
            capability: applicationCapabilities.update,
            authorizerData: session.user ? { userId: session.user.id } : null,
        },
        canDestroyApplication: {
            capability: applicationCapabilities.destroy,
            authorizerData: session.user ? { userId: session.user.id } : null,
        },
    }),
    metadata: () => ({ title: 'Søknadsperiode' }),
    render: ({ data, session, capabilities }) => {
        const { period, applications, committees } = data
        const userId = session.user?.id

        const periodWithApplications = {
            ...period,
            committeesParticipating: period.committeesParticipating.map(part => ({
                ...part,
                priority: applications.find(
                    application => application.applicationPeriodCommitteeId === part.id
                )?.priority ?? null,
                text: applications.find(
                    application => application.applicationPeriodCommitteeId === part.id
                )?.text ?? ''
            })).toSorted((partOne, partTwo) => {
                if (partOne.priority === null && partTwo.priority === null) return 0
                if (partOne.priority === null) return 1
                if (partTwo.priority === null) return -1
                return partOne.priority - partTwo.priority
            })
        }

        // The list is already sorted with the applied-to committees first, so the prioritized ones
        // form a prefix that can be handed to the reorderable list as one block.
        const appliedTo = periodWithApplications.committeesParticipating
            .filter(part => part.priority !== null)
        const notAppliedTo = periodWithApplications.committeesParticipating
            .filter(part => part.priority === null)

        type CommitteeParticipation = typeof periodWithApplications.committeesParticipating[number]

        const renderCommitteeCard = (part: CommitteeParticipation, sessionOfRequest: ServerPageSession) => {
            const cmsCapabilities = runCapabilities(sessionOfRequest, {
                canEditParagraph: {
                    capability: committeeParticipationCapabilities.updateParagraphContent,
                    authorizerData: { groupId: part.committee.groupId },
                },
                canEditVideoLink: {
                    capability: committeeParticipationCapabilities.updateVideoLink,
                    authorizerData: { groupId: part.committee.groupId },
                },
            })

            return (<BackdropImage
                image={part.committee.logoImage}
                imageSize={170}
            >
                <div className="
                    h-full flex flex-col p-2
                    [&>h2]:shrink-0 [&>h2]:text-l [&>h2]:font-bold [&>h2]:mb-2
                ">
                    <h2>{part.committee.name}</h2>
                    <CmsParagraph
                        className="
                            flex-[1_1_auto] min-h-0 mb-2 overflow-hidden
                            max-mobile:max-h-[calc(14*var(--gap))]
                            [mask-image:linear-gradient(to_bottom,black_calc(100%-2*var(--gap)),transparent)]
                        "
                        capabilities={{ canEdit: cmsCapabilities.canEditParagraph }}
                        cmsParagraph={part.paragraph}
                        editor={<CommitteeParticipationParagraphSubmitter
                            implementationParams={{ participationId: part.id }}
                            authorizerData={{ groupId: part.committee.groupId }}
                        >
                            <ParagraphEditor cmsParagraph={part.paragraph} />
                        </CommitteeParticipationParagraphSubmitter>}
                    />
                    <div className="shrink-0 flex gap-[0.5em] items-center flex-wrap">
                        {
                            userId ? (
                                <PopUp
                                    popUpKey={`committee-${part.committee.shortName}-apply`}
                                    showButtonContent={
                                        <span>
                                            {part.priority === null ? 'Søk nå!' : 'Endre søknad'}
                                        </span>
                                    }
                                    showButtonClass={buttonClassName({ className: 'm-0!' })}
                                >
                                    <h1>Søknad til {part.committee.name}</h1>
                                    {
                                        (part.priority === null
                                            ? capabilities.canCreateApplication.authorized
                                            : capabilities.canUpdateApplication.authorized
                                        ) && (part.priority === null
                                            ? <CreateApplicationSubmitter
                                                params={{ userId, committeeParticipationId: part.id }}
                                                authorizerData={{ userId }}
                                                closePopUpOnSuccess={`committee-${part.committee.shortName}-apply`}
                                                refreshOnSuccess
                                                submitText="Send søknad"
                                            >
                                                <CreateApplicationField
                                                    kind="text"
                                                    name="text"
                                                    label="Søknadstekst"
                                                    className="min-w-[50vw] h-[20vh]"
                                                />
                                            </CreateApplicationSubmitter>
                                            : <UpdateApplicationSubmitter
                                                params={{ userId, committeeParticipationId: part.id }}
                                                authorizerData={{ userId }}
                                                defaultValues={{ text: part.text }}
                                                closePopUpOnSuccess={`committee-${part.committee.shortName}-apply`}
                                                refreshOnSuccess
                                                submitText="Endre søknad"
                                            >
                                                <UpdateApplicationField
                                                    kind="text"
                                                    name="text"
                                                    label="Søknadstekst"
                                                    className="min-w-[50vw] h-[20vh]"
                                                />
                                            </UpdateApplicationSubmitter>
                                        )
                                    }
                                    {
                                        part.priority !== null && capabilities.canDestroyApplication.authorized && (
                                            <DestroyApplicationSubmitter
                                                refreshOnSuccess
                                                closePopUpOnSuccess={
                                                    `committee-${part.committee.shortName}-apply`
                                                }
                                                params={{ userId, committeeParticipationId: part.id }}
                                                authorizerData={{ userId }}
                                                confirmation={{
                                                    confirm: true,
                                                    text: 'Er du sikker på at du vil slette søknaden?',
                                                }}
                                                submitColor="error"
                                                submitText="Slett søknad"
                                            />
                                        )
                                    }
                                </PopUp>
                            ) : <ButtonLink href={appHref('/login')} className="m-0!">
                            Logg inn for å søke
                            </ButtonLink>
                        }
                        <ButtonLink
                            href={appHref(`/committees/${part.committee.shortName}`)} color="neutral" className="m-0!"
                        >
                        Les mer
                        </ButtonLink>
                        <CommitteeParticipationVideoLinkSubmitter
                            implementationParams={{ participationId: part.id }}
                            authorizerData={{ groupId: part.committee.groupId }}
                        >
                            <CmsLink
                                className="
                                    min-w-0! h-auto!
                                    [&>a]:static! [&>a]:w-auto! [&>a]:h-auto!
                                    [&>span]:static! [&>span]:w-auto! [&>span]:h-auto!
                                "
                                cmsLink={part.videoLink}
                                disabled={!videoLinkIsSet(part.videoLink)}
                                capabilities={{ canEdit: cmsCapabilities.canEditVideoLink }}
                            />
                        </CommitteeParticipationVideoLinkSubmitter>
                    </div>
                </div>
            </BackdropImage>)
        }

        return (
            <PageWrapper headerItem={
                (
                    capabilities.canUpdatePeriod.authorized
                    || capabilities.canRemoveAllApplicationTexts.authorized
                    || capabilities.canDestroyPeriod.authorized
                ) && (
                    <SettingsHeaderItemPopUp popUpKey={`period-${period.name}-settings`} scale={35}>
                        {capabilities.canUpdatePeriod.authorized && (
                            <CreateUpdateApplicationPeriodForm
                                committees={committees}
                                closePopUpOnSuccess={`period-${period.name}-settings`}
                                period={period}
                            />
                        )}
                        {capabilities.canRemoveAllApplicationTexts.authorized && (
                            <>
                                <p>
                                    Når søknadsperioden er over og plassene er fordelt, anbefaler vi av
                                    personvernhensyn å fjerne alle søknadstekstene. Det kan gjøres her. Historikken
                                    over hvem som har søkt på hva, blir ikke slettet, men alle søknadstekstene
                                    byttes ut med teksten «SLETTET TEKST».
                                </p>
                                <RemoveAllApplicationTextsSubmitter
                                    params={{ name: period.name }}
                                    confirmation={{
                                        confirm: true,
                                        text: `
                                            Er du sikker på at du vil fjerne alle søknadstekster i denne perioden?
                                            Dette kan ikke angres!
                                        `,
                                    }}
                                    submitColor="error"
                                    submitText="Fjern alle søknadstekster"
                                    closePopUpOnSuccess={`period-${period.name}-settings`}
                                    refreshOnSuccess
                                />
                            </>
                        )}
                        {capabilities.canDestroyPeriod.authorized && (
                            <>
                                <p>
                                    Du kan slette søknadsperioden, men da slettes også alle søknadene i den.
                                    Vi anbefaler heller å fjerne alle søknadstekstene i stedet for å slette
                                    søknadsperioden.
                                </p>
                                <DestroyApplicationPeriodSubmitter
                                    params={{ name: period.name }}
                                    confirmation={{
                                        confirm: true,
                                        text: `
                                            Er du sikker på at du vil slette denne søknadsperioden?
                                            Dette kan ikke angres!
                                        `,
                                    }}
                                    submitColor="error"
                                    submitText="Slett søknadsperiode"
                                    closePopUpOnSuccess={`period-${period.name}-settings`}
                                    refreshOnSuccess
                                    navigateWith={appHref('/applications')}
                                />
                            </>
                        )}
                    </SettingsHeaderItemPopUp>
                )
            }>
                <div className="
                    rounded-round grid grid-cols-1 gap-2
                    max-mobile:p-2
                ">
                    <div />

                    <div className="flex flex-wrap gap-2">
                        <div className={periodDateItemClassName}>
                            <b>Søknadsstart:</b>
                            <DateComponent date={period.startDate} includeTime />
                        </div>
                        <div className={periodDateItemClassName}>
                            <b>Søknadsfrist:</b>
                            <DateComponent date={period.endDate} includeTime />
                        </div>
                        <div className={periodDateItemClassName}>
                            <b>Frist for prioritering:</b>
                            <DateComponent date={period.endPriorityDate} includeTime />
                        </div>

                        {
                            period.endDate.getTime() > (new Date()).getTime() && (
                                <div className={`
                                    ${periodDateItemClassName}
                                    flex-wrap
                                `}>
                                    <b>Nedtelling:</b>
                                    <div className="
                                        text-m
                                        [&_a]:text-inherit [&_a]:no-underline
                                    ">
                                        <SiteLink
                                            href={appHref(`/applications/${encodeURIComponent(period.name)}/countdown`)}
                                        >
                                            <CountDown referenceDate={period.endDate} />
                                        </SiteLink>
                                    </div>
                                </div>
                            )
                        }
                    </div>

                    <div className="m-0 pt-2 grid gap-2">
                        {
                            userId !== undefined && appliedTo.length > 0 && (
                                <PrioritizedCommittees
                                    userId={userId}
                                    periodId={period.id}
                                    items={appliedTo.map(part => ({
                                        committeeParticipationId: part.id,
                                        card: renderCommitteeCard(part, session),
                                    }))}
                                />
                            )
                        }
                        {
                            notAppliedTo.map(part => (
                                <div key={part.committee.id} className={committeeCardClassName}>
                                    <div className={committeeCardBodyClassName}>
                                        {renderCommitteeCard(part, session)}
                                    </div>
                                </div>
                            ))
                        }
                    </div>
                </div>
            </PageWrapper>
        )
    },
})

export default page
export { generateMetadata }

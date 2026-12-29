import { committeeCardBodyClassName, committeeCardClassName } from './committeeCardClassNames'
import PrioritizedCommittees from './PrioritizedCommittees'
import {
    committeeParticipationClientCapabilities,
} from '@/capabilities/applications/committeeParticipation/clientCapabilities'
import ButtonLink from '@/components/UI/ButtonLink'
import { buttonClassName } from '@/components/UI/buttonClassName'
import { default as DateComponent } from '@/components/Date/Date'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import CountDown from '@/components/CountDown/CountDown'
import BackdropImage from '@/components/BackdropImage/BackdropImage'
import CmsParagraph from '@/components/Cms/CmsParagraph/CmsParagraph'
import CmsLink from '@/components/Cms/CmsLink/CmsLink'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import PopUp from '@/components/PopUp/PopUp'
import { SettingsHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import CreateUpdateApplicationPeriodForm from '@/app/(omegaweb)/applications/CreateUpdateApplicationPeriodForm'
import {
    CreateApplicationSubmitter,
    DestroyApplicationPeriodSubmitter,
    DestroyApplicationSubmitter,
    RemoveAllApplicationTextsSubmitter,
    UpdateApplicationPeriodSubmitter,
    UpdateApplicationSubmitter,
} from '@/app/(omegaweb)/applications/ApplicationSubmitters'
import { applicationServerCapabilities } from '@/capabilities/applications/serverCapabilities'
import { committeeServerCapabilities } from '@/capabilities/groups/committees/serverCapabilities'
import { applicationPeriodCapabilities } from '@/capabilities/applications/periods/capabilities'
import { applicationPeriodServerCapabilities } from '@/capabilities/applications/periods/serverCapabilities'
import { videoLinkIsSet } from '@/services/applications/committeeParticipation/constants'
import { runCapability } from '@/auth/authorizer/capabilities'
import { serverPage } from '@/app/ServerPage'
import SiteLink from '@/components/SiteLink/SiteLink'
import { committeeRoutes } from '@/app/(omegaweb)/committees/routes'
import { appHref } from '@/lib/sites/href'
import type { PageOperationArgs } from '@/app/ServerPage'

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
        const period = await applicationPeriodServerCapabilities.read({
            params: { name: decodeURIComponent(params.periodName) },
        })
        const readsApplicationCounts = runCapability(session, {
            capability: applicationPeriodCapabilities.readApplicationCounts,
        }).authorized
        const [applications, committees, participating] = await Promise.all([
            userId
                ? applicationServerCapabilities.readForUser({ params: { userId, periodId: period.id } })
                : [],
            committeeServerCapabilities.readAll({}),
            readsApplicationCounts
                ? applicationPeriodServerCapabilities.readApplicationCounts({ params: { name: period.name } })
                : [],
        ])
        return { period, applications, committees, participating }
    },
    metadata: () => ({ title: 'Søknadsperiode' }),
    render: ({ data, session }) => {
        const { period, applications, committees, participating } = data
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

        const renderCommitteeCard = (part: CommitteeParticipation) => (<BackdropImage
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
                    cmsParagraph={part.paragraph}
                    capability={ClientCapabilities.bind(
                        ClientCapabilities.under(committeeParticipationClientCapabilities, 'updateParagraphContent'),
                        {
                            implementationParams: { participationId: part.id },
                            authorizerData: { groupId: part.committee.groupId },
                        },
                    )}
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
                                    part.priority === null
                                        ? <Form.Form
                                            submitter={Submitter.bind(CreateApplicationSubmitter, {
                                                params: { userId, committeeParticipationId: part.id },
                                                authorizerData: { userId },
                                            })}
                                            closePopUpOnSuccess={`committee-${part.committee.shortName}-apply`}
                                            refreshOnSuccess
                                            submitText="Send søknad"
                                        />
                                        : <Form.Form
                                            submitter={Submitter.bind(UpdateApplicationSubmitter, {
                                                params: { userId, committeeParticipationId: part.id },
                                                authorizerData: { userId },
                                            })}
                                            defaultValues={{ text: part.text }}
                                            closePopUpOnSuccess={`committee-${part.committee.shortName}-apply`}
                                            refreshOnSuccess
                                            submitText="Endre søknad"
                                        />
                                }
                                {
                                    part.priority !== null && (
                                        <Form.Form
                                            submitter={Submitter.bind(DestroyApplicationSubmitter, {
                                                params: { userId, committeeParticipationId: part.id },
                                                authorizerData: { userId },
                                            })}
                                            refreshOnSuccess
                                            closePopUpOnSuccess={
                                                `committee-${part.committee.shortName}-apply`
                                            }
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
                    <ButtonLink to={committeeRoutes.committee(part.committee)} color="neutral" className="m-0!">
                        Les mer
                    </ButtonLink>
                    <CmsLink
                        className="
                            min-w-0! h-auto!
                            [&>a]:static! [&>a]:w-auto! [&>a]:h-auto!
                            [&>span]:static! [&>span]:w-auto! [&>span]:h-auto!
                        "
                        cmsLink={part.videoLink}
                        disabled={!videoLinkIsSet(part.videoLink)}
                        capability={ClientCapabilities.bind(
                            ClientCapabilities.under(committeeParticipationClientCapabilities, 'updateVideoLink'),
                            {
                                implementationParams: { participationId: part.id },
                                authorizerData: { groupId: part.committee.groupId },
                            },
                        )}
                    />
                </div>
            </div>
        </BackdropImage>)

        return (
            <PageWrapper headerItem={
                // Whoever may change the period may also empty or delete it: the three have one authorizer.
                <Form.Allowed submitter={UpdateApplicationPeriodSubmitter}>
                    <SettingsHeaderItemPopUp
                        popUpKey={`period-${period.name}-settings`}
                        ariaLabel={`Innstillinger for ${period.name}`}
                        scale={35}
                    >
                        <CreateUpdateApplicationPeriodForm
                            committees={committees}
                            closePopUpOnSuccess={`period-${period.name}-settings`}
                            period={period}
                            participating={participating}
                        />
                        <Form.Allowed submitter={RemoveAllApplicationTextsSubmitter}>
                            <p>
                                Når søknadsperioden er over og plassene er fordelt, anbefaler vi av
                                personvernhensyn å fjerne alle søknadstekstene. Det kan gjøres her. Historikken
                                over hvem som har søkt på hva, blir ikke slettet, men alle søknadstekstene
                                byttes ut med teksten «SLETTET TEKST».
                            </p>
                            <Form.Form
                                submitter={Submitter.bind(RemoveAllApplicationTextsSubmitter, {
                                    params: { name: period.name },
                                })}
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
                        </Form.Allowed>
                        <Form.Allowed submitter={DestroyApplicationPeriodSubmitter}>
                            <p>
                                Du kan slette søknadsperioden, men da slettes også alle søknadene i den.
                                Vi anbefaler heller å fjerne alle søknadstekstene i stedet for å slette
                                søknadsperioden.
                            </p>
                            <Form.Form
                                submitter={Submitter.bind(DestroyApplicationPeriodSubmitter, {
                                    params: { name: period.name },
                                })}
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
                            />
                        </Form.Allowed>
                    </SettingsHeaderItemPopUp>
                </Form.Allowed>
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
                                        card: renderCommitteeCard(part),
                                    }))}
                                />
                            )
                        }
                        {
                            notAppliedTo.map(part => (
                                <div key={part.committee.id} className={committeeCardClassName}>
                                    <div className={committeeCardBodyClassName}>
                                        {renderCommitteeCard(part)}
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

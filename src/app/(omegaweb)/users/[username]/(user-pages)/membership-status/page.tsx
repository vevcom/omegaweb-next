import { UpdateOmegaMembershipLevelSubmitter, UpdateOmegaMembershipOrderSubmitter } from './OmegaMembershipSubmitters'
import { texts } from './texts'
import Card from '@/components/UI/Card'
import { getProfileForUserPage } from '@/app/(omegaweb)/users/[username]/(user-pages)/getProfileForUserPage'
import { CreateAdmissionTrialSubmitter } from '@/components/Admission/AdmissionSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { admissionCapabilities } from '@/capabilities/admission/capabilities'
import { admissionServerCapabilities } from '@/capabilities/admission/serverCapabilities'
import { admissionDisplayNames, allAdmissions } from '@/services/admission/constants'
import { OMEGA_MEMBERSHIP_LEVEL_RANKING, OmegaMembershipLevelConfig } from '@/services/groups/constants'
import { sexConfig } from '@/services/users/constants'
import { serverPage, withFallback } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params, session }: PageOperationArgs<{ username: string }>) => {
        const { profile } = await getProfileForUserPage(params, 'membership-status', session)
        const userId = profile.user.id

        // Someone who may not read the trials still gets the page, without them.
        const trials = await withFallback(
            admissionServerCapabilities.readTrial({ params: { userId } }),
            [],
            ['UNAUTHORIZED', 'UNAUTHENTICATED']
        )

        return { profile, sittedTrials: trials.map(trial => trial.admission) }
    },
    capabilities: (data) => ({
        readTrials: { capability: admissionCapabilities.readTrial, authorizerData: { userId: data.profile.user.id } },
    }),
    render: ({ data, allowed, session, pickText }) => {
        const { profile } = data
        const { id: userId } = profile.user

        const currentLevel = profile.omegaMembership.level
        const sittedTrials = new Set(data.sittedTrials)

        // Only a soelle sits trials, so that is the only time registering one would be accepted.
        const registrarId = currentLevel === 'SOELLE' ? session.user?.id : undefined

        return (
            <Card>
                <h2>{pickText(texts.membershipStatus)}</h2>

                {/* Highest standing first, so the ladder is read from the top down. */}
                <ol className="flex flex-col gap-2 list-none mt-(--card-padding) mx-0 mb-0 p-0">
                    {[...OMEGA_MEMBERSHIP_LEVEL_RANKING].reverse().map(level => (
                        <li key={level} className="flex flex-col gap-2">
                            <div className={`
                                flex items-center justify-between gap-2 p-(--card-padding) border-2 rounded-round
                                ${level === currentLevel
                            ? 'border-primary bg-base-300 text-base-content font-bold'
                            : 'border-transparent bg-base-200 text-base-content/80'}
                            `}
                            >
                                <span>
                                    {level === 'SYSKEN'
                                        ? sexConfig[profile.user.sex ?? 'OTHER'].title
                                        : OmegaMembershipLevelConfig[level].name}
                                </span>
                                {level === currentLevel
                                    ? <span className="text-[0.8rem] font-normal uppercase tracking-[0.05em] text-primary">
                                        {pickText(texts.youAreHere)}
                                    </span>
                                    : (
                                        <Form.Form
                                            submitter={Submitter.bind(UpdateOmegaMembershipLevelSubmitter, {
                                                params: { userId, omegaMembershipLevel: level, onlyUpgrade: false },
                                            })}
                                            className="m-0! p-0! text-[0.8rem]!"
                                            submitText={texts.moveHere}
                                            submitColor="neutral"
                                            refreshOnSuccess
                                            confirmation={{
                                                confirm: true,
                                                text: 'Er du sikker? Opptaksprøver nullstilles om brukeren ' +
                                                    'flyttes ned.',
                                            }}
                                        />
                                    )}
                            </div>

                            {/* The trials are what carries a soelle up to sysken, so they sit in the
                                gap between the two. Hidden from anyone who may not read them, since
                                empty boxes would read as "none sat" rather than "not shown". */}
                            {level === 'SYSKEN' && allowed.readTrials.authorized && (
                                <ul className="flex flex-wrap gap-2 list-none m-0 py-0 px-(--card-padding)">
                                    {allAdmissions.map(admission => (
                                        <li
                                            key={admission}
                                            className={`
                                                flex flex-col items-center gap-2 flex-[1_1_0] min-w-[8rem]
                                                p-[calc(2*var(--rounding))] text-center border-2 rounded-round
                                                max-mobile:basis-full
                                                ${sittedTrials.has(admission)
                                            ? 'border-solid border-success text-base-content'
                                            : 'border-dashed border-[#adb5bd] text-base-content/80'}
                                            `}
                                        >
                                            <span>{admissionDisplayNames[admission]}</span>
                                            {registrarId !== undefined && !sittedTrials.has(admission) && (
                                                <Form.Form
                                                    submitter={Submitter.bind(CreateAdmissionTrialSubmitter, {
                                                        params: { admission, registeredById: registrarId },
                                                        authorizerData: { callerId: registrarId },
                                                    })}
                                                    className="m-0! p-0! text-[0.8rem]!"
                                                    defaultValues={{ userId }}
                                                    submitText={texts.register}
                                                    submitColor="neutral"
                                                    refreshOnSuccess
                                                />
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </li>
                    ))}
                </ol>

                <section className="
                    mt-(--card-padding) pt-(--card-padding) border-t border-base-300
                    [&_h3]:mt-0 [&_h3]:mx-0 [&_h3]:mb-2
                ">
                    <h3>{pickText(texts.order)}</h3>
                    <p>{pickText(texts.membershipIsOfOrder(profile.omegaMembership.order))}</p>
                    <Form.Form
                        submitter={Submitter.bind(UpdateOmegaMembershipOrderSubmitter, { params: { userId } })}
                        defaultValues={{ order: profile.omegaMembership.order }}
                        submitText={texts.changeOrder}
                        refreshOnSuccess
                    />
                </section>
            </Card>
        )
    },
})

export default page
export { generateMetadata }

import LockerNotFound from './LockerNotFound'
import CreateLockerReservationForm from './CreateLockerReservationForm'
import UpdateLockerReservationForm from './UpdateLockerReservationForm'
import UpdateLockerForm from './UpdateLockerForm'
import {
    CreateLockerReservationSubmitter,
    DeactivateLockerReservationSubmitter,
    UpdateLockerReservationSubmitter,
} from './LockerReservationSubmitters'
import { texts } from './texts'
import { texts as lockerTexts } from '@/app/(omegaweb)/lockers/texts'
import { DestroyLockerSubmitter, UpdateLockerSubmitter } from '@/app/(omegaweb)/lockers/LockerSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import BackLink from '@/components/HeaderItems/BackLink'
import { lockerServerCapabilities } from '@/capabilities/lockers/serverCapabilities'
import { lockerLocationServerCapabilities } from '@/capabilities/lockers/locations/serverCapabilities'
import { groupServerCapabilities } from '@/capabilities/groups/serverCapabilities'
import { lockerReservationCapabilities } from '@/capabilities/lockers/reservations/capabilities'
import { assertGroupValidity } from '@/services/groups/assertGroupValidity'
import { inferGroupName } from '@/lib/groups/inferGroupName'
import { displayDate } from '@/lib/dates/displayDate'
import { Require } from '@/auth/authorizer/Require'
import { runCapability } from '@/auth/authorizer/capabilities'
import { serverPage, withFallback } from '@/app/ServerPage'
import { appHref } from '@/lib/sites/href'
import type { PageOperationArgs } from '@/app/ServerPage'

const lockerClassName = 'flex flex-wrap items-start gap-4 my-4'
const cardClassName = `
    flex-[1_1_320px] max-w-[480px] py-4 px-6 rounded-round bg-base-200 shadow-soft
    [&>h2]:mb-0
`

const { page, generateMetadata } = serverPage({
    operation: async ({ params, session }: PageOperationArgs<{ id: string }>) => {
        const lockerId = parseInt(params.id, 10)

        // A missing locker renders its own view rather than the not-found page - and so does an id
        // that is not a number, which the read turns down as BAD PARAMETERS. Every other failure
        // (not logged in, no access to lockers) is left for serverPage to handle.
        const locker = await withFallback(
            lockerServerCapabilities.read({ params: { id: lockerId } }),
            null,
            ['NOT FOUND', 'BAD PARAMETERS']
        )
        if (!locker) {
            return { lockerId, locker: null, groupOptions: [], user: null, locations: [] } as const
        }

        const { user } = Require.user()
            .auth(session).requireAuthorized().session

        const [groups, locations] = await Promise.all([
            groupServerCapabilities.readGroupsOfUser({ params: { userId: user.id } }),
            lockerLocationServerCapabilities.readAll({}),
        ])

        // Groups the user has left are not offered: reserving on behalf of a group takes an active membership.
        const groupOptions = groups.filter(group => runCapability(session, {
            capability: lockerReservationCapabilities.create,
            authorizerData: { userId: user.id, groupId: group.id },
        }).authorized).map(group => ({ value: group.id, label: inferGroupName(group) }))

        return { lockerId, locker, groupOptions, user, locations } as const
    },
    metadata: (data) => ({ title: data.locker ? texts.lockerWithNumber(data.lockerId) : lockerTexts.locker }),
    render: ({ data, pickText }) => {
        const header = <BackLink href={appHref('/lockers')} label={texts.allLockers} />

        if (!data.locker) {
            return (
                <PageWrapper headerItem={header}>
                    <div className={lockerClassName}>
                        <LockerNotFound />
                    </div>
                </PageWrapper>
            )
        }
        const { lockerId, locker, groupOptions, user, locations } = data
        const reservation = locker.LockerReservation.at(0)
        const groupName = reservation?.group ? inferGroupName(assertGroupValidity(reservation.group)) : null

        return (
            <PageWrapper headerItem={header}>
                <div className={lockerClassName}>
                    <section className={cardClassName}>
                        <h2>{pickText(texts.lockerWithNumber(lockerId))}</h2>
                        <p className="text-base-content/80 mb-4">
                            {locker.building}, {pickText(lockerTexts.onFloor(locker.floor))}
                        </p>
                        {reservation ? (
                            <dl className="
                                grid grid-cols-[auto_1fr] gap-x-4 gap-y-2
                                [&>dt]:text-base-content/80
                                [&>dd]:m-0
                            ">
                                <dt>{pickText(lockerTexts.reservedBy)}</dt>
                                <dd>{reservation.user.firstname} {reservation.user.lastname}</dd>
                                {groupName && <>
                                    <dt>{pickText(texts.onBehalfOf)}</dt>
                                    <dd>{groupName}</dd>
                                </>}
                                <dt>{pickText(lockerTexts.until)}</dt>
                                <dd>
                                    {pickText(reservation.endDate
                                        ? displayDate(reservation.endDate, false)
                                        : texts.indefinitely)}
                                </dd>
                            </dl>
                        ) : (
                            <p className="text-success font-medium">{pickText(texts.isFree)}</p>
                        )}
                        {reservation && (
                            <Form.Form
                                submitter={Submitter.bind(DeactivateLockerReservationSubmitter, {
                                    params: { id: reservation.id },
                                    authorizerData: { userId: reservation.user.id },
                                })}
                                className="mt-4"
                                submitText={texts.release}
                                submitColor="error"
                                refreshOnSuccess
                                confirmation={{
                                    confirm: true,
                                    text: `Er du sikker på at du vil frigi skap ${lockerId}? ` +
                                        'Reservasjonen avsluttes nå, og skapet blir ledig for andre.',
                                }}
                            />
                        )}
                    </section>

                    {reservation ? (
                        <Form.Allowed
                            submitter={Submitter.bind(UpdateLockerReservationSubmitter, {
                                authorizerData: { userId: reservation.user.id, groupId: null },
                            })}
                        >
                            <section className={cardClassName}>
                                <UpdateLockerReservationForm
                                    reservation={{
                                        id: reservation.id,
                                        userId: reservation.user.id,
                                        groupId: reservation.group?.id ?? null,
                                        endDate: reservation.endDate,
                                    }}
                                    groupOptions={groupOptions}
                                />
                            </section>
                        </Form.Allowed>
                    ) : (
                        <Form.Allowed
                            submitter={Submitter.bind(CreateLockerReservationSubmitter, {
                                authorizerData: { userId: user.id, groupId: null },
                            })}
                        >
                            <section className={cardClassName}>
                                <CreateLockerReservationForm
                                    lockerId={lockerId}
                                    userId={user.id}
                                    groupOptions={groupOptions}
                                />
                            </section>
                        </Form.Allowed>
                    )}

                    <Form.Allowed submitter={UpdateLockerSubmitter}>
                        <section className={cardClassName}>
                            <UpdateLockerForm
                                lockerId={lockerId}
                                current={{ building: locker.building, floor: locker.floor }}
                                locations={locations}
                            />
                            <Form.Allowed submitter={DestroyLockerSubmitter}>
                                {reservation ? (
                                    <p className="mt-4 text-base-content/80">
                                        {pickText(texts.releaseBeforeDeleting)}
                                    </p>
                                ) : (
                                    <Form.Form
                                        submitter={Submitter.bind(DestroyLockerSubmitter, { params: { id: lockerId } })}
                                        className="mt-4"
                                        submitText={texts.deleteLocker}
                                        submitColor="error"
                                        confirmation={{
                                            confirm: true,
                                            text: `Er du sikker på at du vil slette skap ${lockerId}? ` +
                                                'Tidligere reservasjoner av det slettes også.',
                                        }}
                                    />
                                )}
                            </Form.Allowed>
                        </section>
                    </Form.Allowed>
                </div>
            </PageWrapper>
        )
    },
})

export default page
export { generateMetadata }

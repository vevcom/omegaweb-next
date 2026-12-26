import {
    CreateFreezePeriodSubmitter,
    DestroyFreezePeriodSubmitter,
    UpdateFreezePeriodSubmitter,
} from './FreezePeriodSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { AddHeaderItemPopUp, SettingsHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import DateDisplay from '@/components/Date/Date'
import { dotFreezePeriodServerCapabilities } from '@/capabilities/dots/freezePeriods/serverCapabilities'
import { dotFreezePeriodCapabilities } from '@/capabilities/dots/freezePeriods/capabilities'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'
import { serverPage } from '@/app/ServerPage'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'

const statusBadge = 'py-[0.2em] px-[0.6em] rounded-[0.4em] whitespace-nowrap'

const statusClass: Record<FreezePeriodStatus['style'], string> = {
    upcoming: `
        ${statusBadge}
        bg-[color-mix(in_srgb,var(--color-primary),white_50%)] text-primary
    `,
    active: `
        ${statusBadge}
        bg-[color-mix(in_srgb,var(--color-success),white_50%)] text-success
    `,
    finished: `
        ${statusBadge}
        bg-base-300 text-base-content/80
    `,
}

const createPopUpKey = 'createDotFreezePeriod'

const { page, generateMetadata } = serverPage({
    route: adminRoutes.dotsFreezePeriods,
    operation: async ({ session }) => {
        await authorizeAdminPage('dots-freeze-periods', session)
        return dotFreezePeriodServerCapabilities.readAll({})
    },
    capabilities: () => ({
        createFreezePeriod: { capability: dotFreezePeriodCapabilities.create },
        updateFreezePeriod: { capability: dotFreezePeriodCapabilities.update },
        destroyFreezePeriod: { capability: dotFreezePeriodCapabilities.destroy },
    }),
    metadata: () => ({ title: 'Frysperioder for prikker' }),
    render: ({ data: freezePeriods, allowed }) => {
        const now = new Date()

        return (
            <PageWrapper headerItem={allowed.createFreezePeriod.authorized &&
                <AddHeaderItemPopUp popUpKey={createPopUpKey}>
                    <Form.Form
                        submitter={CreateFreezePeriodSubmitter}
                        title="Ny frysperiode"
                        submitText="Lag frysperiode"
                        closePopUpOnSuccess={createPopUpKey}
                        refreshOnSuccess
                    />
                </AddHeaderItemPopUp>
            }>
                <div className="p-[1em]">
                    <i>Dette er perioder der prikker ikke fjernes</i>
                    <p>
                        Tid inne i en frysperiode teller ikke mot hvor lenge en prikk varer. Utløpstider regnes ut
                        på nytt hver gang prikker leses, så en frysperiode som legges til eller endres her påvirker
                        også prikker som allerede er delt ut.
                    </p>
                    {
                        freezePeriods.length === 0 ?
                            <i>Ingen frysperioder er lagt inn</i> :
                            <table className="ohma-table">
                                <thead>
                                    <tr>
                                        <th>Start</th>
                                        <th>Slutt</th>
                                        <th>Grunn</th>
                                        <th>Status</th>
                                        <th></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {freezePeriods.map(freezePeriod => {
                                        const status = statusOf(freezePeriod, now)
                                        const popUpKey = `dotFreezePeriodSettings ${freezePeriod.id}`

                                        return (
                                            <tr key={freezePeriod.id}>
                                                <td><DateDisplay date={freezePeriod.start} includeTime={false} /></td>
                                                <td><DateDisplay date={freezePeriod.end} includeTime={false} /></td>
                                                <td>{freezePeriod.reason}</td>
                                                <td>
                                                    <span className={statusClass[status.style]}>{status.text}</span>
                                                </td>
                                                <td>
                                                    <SettingsHeaderItemPopUp
                                                        popUpKey={popUpKey}
                                                        ariaLabel={`Innstillinger for frysperioden «${freezePeriod.reason}»`}
                                                    >
                                                        {allowed.updateFreezePeriod.authorized &&
                                                        <Form.Form
                                                            submitter={Submitter.bind(UpdateFreezePeriodSubmitter, {
                                                                params: { id: freezePeriod.id },
                                                            })}
                                                            defaultValues={{
                                                                start: freezePeriod.start,
                                                                end: freezePeriod.end,
                                                                reason: freezePeriod.reason,
                                                            }}
                                                            title="Endre frysperiode"
                                                            submitText="Endre"
                                                            closePopUpOnSuccess={popUpKey}
                                                            refreshOnSuccess
                                                        />
                                                        }

                                                        {allowed.destroyFreezePeriod.authorized &&
                                                        <Form.Form
                                                            submitter={Submitter.bind(DestroyFreezePeriodSubmitter, {
                                                                params: { id: freezePeriod.id },
                                                            })}
                                                            submitText="Slett"
                                                            submitColor="error"
                                                            confirmation={{
                                                                confirm: true,
                                                                text: 'Er du sikker på at du vil slette denne ' +
                                                                    'frysperioden?'
                                                            }}
                                                            refreshOnSuccess
                                                        />
                                                        }
                                                    </SettingsHeaderItemPopUp>
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                    }
                </div>
            </PageWrapper>
        )
    },
})

type FreezePeriodStatus = {
    text: string
    style: 'upcoming' | 'active' | 'finished'
}

function statusOf(freezePeriod: { start: Date, end: Date }, now: Date): FreezePeriodStatus {
    if (now < freezePeriod.start) return { text: 'Kommende', style: 'upcoming' }
    if (now < freezePeriod.end) return { text: 'Aktiv', style: 'active' }
    return { text: 'Ferdig', style: 'finished' }
}

export default page
export { generateMetadata }

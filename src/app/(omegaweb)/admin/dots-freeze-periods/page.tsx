import {
    CreateFreezePeriodSubmitter,
    DestroyFreezePeriodSubmitter,
    UpdateFreezePeriodSubmitter,
} from './FreezePeriodSubmitters'
import { texts } from './texts'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { AddHeaderItemPopUp, SettingsHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import DateDisplay from '@/components/Date/Date'
import { dotFreezePeriodServerCapabilities } from '@/capabilities/dots/freezePeriods/serverCapabilities'
import { dotFreezePeriodCapabilities } from '@/capabilities/dots/freezePeriods/capabilities'
import { serverPage } from '@/app/ServerPage'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import type { PageOperationArgs } from '@/app/ServerPage'
import type { LanguageText } from '@/lib/languages'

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
    operation: async ({ session }: PageOperationArgs) => {
        await authorizeAdminPage('dots-freeze-periods', session)
        return dotFreezePeriodServerCapabilities.readAll({})
    },
    capabilities: () => ({
        createFreezePeriod: { capability: dotFreezePeriodCapabilities.create },
        updateFreezePeriod: { capability: dotFreezePeriodCapabilities.update },
        destroyFreezePeriod: { capability: dotFreezePeriodCapabilities.destroy },
    }),
    metadata: () => ({ title: texts.freezePeriods }),
    render: ({ data: freezePeriods, allowed, pickText }) => {
        const now = new Date()

        return (
            <PageWrapper headerItem={allowed.createFreezePeriod.authorized &&
                <AddHeaderItemPopUp popUpKey={createPopUpKey}>
                    <Form.Form
                        submitter={CreateFreezePeriodSubmitter}
                        title={texts.newFreezePeriod}
                        submitText={texts.createFreezePeriod}
                        closePopUpOnSuccess={createPopUpKey}
                        refreshOnSuccess
                    />
                </AddHeaderItemPopUp>
            }>
                <div className="p-[1em]">
                    <i>{pickText(texts.whatTheyAre)}</i>
                    <p>{pickText(texts.howTheyCount)}</p>
                    {
                        freezePeriods.length === 0 ?
                            <i>{pickText(texts.noFreezePeriods)}</i> :
                            <table className="ohma-table">
                                <thead>
                                    <tr>
                                        <th>{pickText(texts.start)}</th>
                                        <th>{pickText(texts.end)}</th>
                                        <th>{pickText(texts.reason)}</th>
                                        <th>{pickText(texts.status)}</th>
                                        <th></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {freezePeriods.map(freezePeriod => {
                                        const status = statusOf(freezePeriod, now)

                                        return (
                                            <tr key={freezePeriod.id}>
                                                <td><DateDisplay date={freezePeriod.start} includeTime={false} /></td>
                                                <td><DateDisplay date={freezePeriod.end} includeTime={false} /></td>
                                                <td>{freezePeriod.reason}</td>
                                                <td>
                                                    <span className={statusClass[status.style]}>
                                                        {pickText(status.text)}
                                                    </span>
                                                </td>
                                                <td>
                                                    <SettingsHeaderItemPopUp
                                                        popUpKey={`dotFreezePeriodSettings ${freezePeriod.id}`}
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
                                                            title={texts.changeFreezePeriod}
                                                            submitText="Endre"
                                                            refreshOnSuccess
                                                        />
                                                        }

                                                        {allowed.destroyFreezePeriod.authorized &&
                                                        <Form.Form
                                                            submitter={Submitter.bind(DestroyFreezePeriodSubmitter, {
                                                                params: { id: freezePeriod.id },
                                                            })}
                                                            submitText={texts.delete}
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
    text: LanguageText
    style: 'upcoming' | 'active' | 'finished'
}

function statusOf(freezePeriod: { start: Date, end: Date }, now: Date): FreezePeriodStatus {
    if (now < freezePeriod.start) return { text: texts.upcoming, style: 'upcoming' }
    if (now < freezePeriod.end) return { text: texts.active, style: 'active' }
    return { text: texts.finished, style: 'finished' }
}

export default page
export { generateMetadata }

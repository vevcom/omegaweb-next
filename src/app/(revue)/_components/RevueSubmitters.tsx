'use client'
import { revueGroupsAtOrdersKind, tickedRevueGroupOrderKind } from './RevueGroupOrderKinds'
import { revueKinds } from './RevueKinds'
import { RevuePaletteFields } from './RevuePaletteFields'
import { RevueReleaseFields } from './RevueReleaseFields'
import { revueAdminRoutes } from '@/app/(revue)/revue/(static-theme)/admin/routes'
import { revueMainLink } from '@/app/(revue)/_lib/revueMainLink'
import { revueYearRoutes } from '@/app/(revue)/revue/[year]/routes'
import { defaultRevuePalette } from '@/app/(revue)/_lib/revueTheme'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { revueCapabilities } from '@/capabilities/revue/capabilities'
import { revueLib } from '@/services/revue/lib'
import type { RevuePalette } from '@/app/(revue)/_lib/revueTheme'
import type { RevueGroupsForNewRevue } from '@/services/revue/groups/types'
import type { AppHref } from '@/lib/sites/href'

/** The year a revue had when its settings were opened, and whether they stand on its page or its admin page. */
export type RevueSettingsOn = { year: number, on: 'revue' | 'admin' }

/** Where a revue is made: from the frontpage, which goes to the new revue, or on the admin page, which lists it. */
export type RevueCreatedOn = 'frontpage' | 'admin'

/** A revue's year, name, release and colours, whose preview shows the colours saved until others are picked. */
export const UpdateRevueSubmitter = Submitter.fromCapability(
    {
        capability: revueCapabilities.update,
        kinds: revueKinds,
        // A revue's year is its address, so a new year goes to it.
        navigateOnSuccess: (saved, { year, on }: RevueSettingsOn, updated) => {
            if (updated.year === year) return null
            return on === 'admin' ? revueAdminRoutes.revues.revue(updated).href : revueYearRoutes.revue(updated).href
        },
    },
    ({ Field, Values }) => ({ palette }: { palette: RevuePalette }) => <>
        <Field kind="number" name="year" label="År" />
        <Field kind="string" name="name" label="Navn" />
        <RevueReleaseFields Field={Field} />
        <RevuePaletteFields members={{ Field, Values }} palette={palette} />
    </>,
)

/**
 * A new revue, and the revue groups it starts with, none to begin with, each at an order chosen for it. Given groups
 * to choose from, the revue and its groups are each a tab.
 */
export const CreateRevueSubmitter = Submitter.fromCapability(
    {
        capability: revueCapabilities.create,
        kinds: {
            ...revueKinds,
            revueGroupsAtOrders: revueGroupsAtOrdersKind,
            tickedRevueGroupOrder: tickedRevueGroupOrderKind,
        },
        navigateOnSuccess: (saved, on: RevueCreatedOn, created) => (
            on === 'frontpage'
                ? revueMainLink({ year: created.year, released: revueLib.isReleased(created, new Date()) }).href
                : null
        ),
    },
    ({ Field, List, Values }) => ({ groups }: { groups: RevueGroupsForNewRevue | null }) => {
        const revueFields = <>
            <Field kind="number" name="year" label="År" />
            <Field kind="string" name="name" label="Navn" />
            <RevueReleaseFields Field={Field} />
            <RevuePaletteFields members={{ Field, Values }} palette={defaultRevuePalette} />
        </>
        if (!groups?.groups.length) return revueFields

        return <>
            <Form.Tab tab="revue">{revueFields}</Form.Tab>
            <Form.Tab tab="groups">
                <div className="flex flex-col gap-3">
                    <p className="m-0 text-base-content/80 max-w-[70ch]">
                        Kryss av gruppene revyen skal ha, og velg ordenen til hver av dem. Gruppene, både
                        komiteer og revyundergrupper, bør som regel migreres til den nye ordenen før de legges
                        inn i revyen. En gruppe kan også legges inn senere, fra revyens adminside.
                    </p>
                    <Field
                        kind="revueGroupsAtOrders"
                        name="groups"
                        groups={groups}
                        // The order of a ticked group is a field of its row, which the schema's message for
                        // it stands at, so the list is placed under each group and shows that group's row.
                        renderOrder={group => <List name="groups" className="ml-7">
                            <Values of={['groups.revueGroupId']}>
                                {([revueGroupId]) => revueGroupId === group.id && <Field
                                    kind="tickedRevueGroupOrder"
                                    name="groups.order"
                                    label="Orden"
                                    revueGroupId={group.id}
                                />}
                            </Values>
                        </List>}
                    />
                </div>
            </Form.Tab>
        </>
    },
)

export const DestroyRevueSubmitter = Submitter.fromCapability({
    capability: revueCapabilities.destroy,
    navigateOnSuccess: (saved, afterDestroy: AppHref) => afterDestroy,
})

'use client'
import { revueGroupsAtOrdersKind, tickedRevueGroupOrderKind } from './RevueGroupOrderKinds'
import { revueKinds } from './RevueKinds'
import { paletteFields, RevueThemePreview } from './RevuePaletteFields'
import { revueLinks } from '@/app/(revue)/links'
import { revueAdminLinks } from '@/app/(revue)/revue/(static-theme)/admin/links'
import { defaultRevuePalette } from '@/app/(revue)/_lib/revueTheme'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { revueCapabilities } from '@/capabilities/revue/capabilities'
import type { RevuePalette } from '@/app/(revue)/_lib/revueTheme'
import type { RevueGroupsForNewRevue } from '@/services/revue/groups/types'
import type { AppHref } from '@/lib/sites/href'

/** The year a revue had when its settings were opened, and whether they stand on its page or its admin page. */
export type RevueSettingsOn = { year: number, on: 'revue' | 'admin' }

/** Where a revue is made: from the frontpage, which goes to the new revue, or on the admin page, which lists it. */
export type RevueCreatedOn = 'frontpage' | 'admin'

/** A revue's year, name and colours, whose preview shows the colours saved until others are picked. */
export const UpdateRevueSubmitter = Submitter.fromCapability(
    {
        capability: revueCapabilities.update,
        kinds: revueKinds,
        // A revue's year is its address, so a new year goes to it.
        navigateOnSuccess: (saved, { year, on }: RevueSettingsOn, updated) => {
            if (updated.year === year) return null
            return on === 'admin' ? revueAdminLinks.revue(updated) : revueLinks.revue(updated)
        },
    },
    ({ Field, Values }) => ({ palette }: { palette: RevuePalette }) => <>
        <Field kind="number" name="year" label="År" />
        <Field kind="string" name="name" label="Navn" />
        <Form.Section legend="Farger" columns={2}>
            {paletteFields.map(({ name, label }) => <Field key={name} kind="hexColour" name={name} label={label} />)}
        </Form.Section>
        <Form.Text>
            <Values of={['themeBackground', 'themePrimary', 'themeSecondary', 'themeAccent']}>
                {([themeBackground, themePrimary, themeSecondary, themeAccent]) => <RevueThemePreview palette={{
                    themeBackground: themeBackground ?? palette.themeBackground,
                    themePrimary: themePrimary ?? palette.themePrimary,
                    themeSecondary: themeSecondary ?? palette.themeSecondary,
                    themeAccent: themeAccent ?? palette.themeAccent,
                }} />}
            </Values>
        </Form.Text>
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
        navigateOnSuccess: (saved, on: RevueCreatedOn, created) => (on === 'frontpage' ? revueLinks.revue(created) : null),
    },
    ({ Field, List, Values }) => ({ groups }: { groups: RevueGroupsForNewRevue | null }) => {
        const revueFields = <>
            <Field kind="number" name="year" label="År" />
            <Field kind="string" name="name" label="Navn" />
            <Form.Section legend="Farger" columns={2}>
                {paletteFields.map(({ name, label }) => <Field key={name} kind="hexColour" name={name} label={label} />)}
            </Form.Section>
            <Form.Text>
                <Values of={['themeBackground', 'themePrimary', 'themeSecondary', 'themeAccent']}>
                    {([themeBackground, themePrimary, themeSecondary, themeAccent]) => <RevueThemePreview palette={{
                        themeBackground: themeBackground ?? defaultRevuePalette.themeBackground,
                        themePrimary: themePrimary ?? defaultRevuePalette.themePrimary,
                        themeSecondary: themeSecondary ?? defaultRevuePalette.themeSecondary,
                        themeAccent: themeAccent ?? defaultRevuePalette.themeAccent,
                    }} />}
                </Values>
            </Form.Text>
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

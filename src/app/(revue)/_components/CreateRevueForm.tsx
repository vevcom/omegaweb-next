'use client'
import { paletteFields, RevueThemePreview } from './RevuePaletteFields'
import { CreateRevueField, CreateRevueList, CreateRevueSubmitter, CreateRevueValues } from './revueSubmitters'
import { defaultRevuePalette } from '@/app/(revue)/_lib/revueTheme'
import { Form } from '@/components/Form/Declared/Form'
import Tabs, { TabPanel } from '@/components/UI/Tabs'
import type { RevueCreatedOn } from './revueSubmitters'
import type { RevueGroupsForNewRevue } from '@/services/revue/groups/types'
import type { ReactNode } from 'react'

type PropTypes = {
    closePopUpOnSuccess?: string,
    /** The frontpage goes to the revue once it is made, and the admin page stays and reads its revues again. */
    on: RevueCreatedOn,
    /** The revue groups to choose from, for those who may read them. Without any the form is the revue alone. */
    groups: RevueGroupsForNewRevue | null,
}

const tabs = [{ key: 'revue', label: 'Revyen' }, { key: 'groups', label: 'Grupper' }]

/** A new revue, and the revue groups it starts with, none to begin with, each at an order chosen for it. */
export default function CreateRevueForm({ closePopUpOnSuccess, on, groups }: PropTypes) {
    const previousRevue = groups?.previousRevue ?? null

    const form = (className: string, children: ReactNode) => <CreateRevueSubmitter
        title="Ny revy"
        className={className}
        submitText="Legg til"
        closePopUpOnSuccess={closePopUpOnSuccess}
        refreshOnSuccess={on === 'admin'}
        navigateWith={on}
        defaultValues={{
            year: previousRevue ? previousRevue.year + 1 : new Date().getUTCFullYear(),
            ...defaultRevuePalette,
        }}
    >
        {children}
    </CreateRevueSubmitter>
    const revueFields = <>
        <CreateRevueField kind="number" name="year" label="År" />
        <CreateRevueField kind="string" name="name" label="Navn" />
        <Form.Section legend="Farger" columns={2}>
            {paletteFields.map(({ name, label }) => <CreateRevueField
                key={name}
                kind="hexColour"
                name={name}
                label={label}
            />)}
        </Form.Section>
        <Form.Text>
            <CreateRevueValues of={['themeBackground', 'themePrimary', 'themeSecondary', 'themeAccent']}>
                {([themeBackground, themePrimary, themeSecondary, themeAccent]) => <RevueThemePreview palette={{
                    themeBackground: themeBackground ?? defaultRevuePalette.themeBackground,
                    themePrimary: themePrimary ?? defaultRevuePalette.themePrimary,
                    themeSecondary: themeSecondary ?? defaultRevuePalette.themeSecondary,
                    themeAccent: themeAccent ?? defaultRevuePalette.themeAccent,
                }} />}
            </CreateRevueValues>
        </Form.Text>
    </>

    if (!groups?.groups.length) return form('min-w-[min(24rem,80vw)]', revueFields)

    return <div className="min-w-[min(90vw,62rem)] h-[calc(100svh-10rem)]">
        <Tabs label="Ny revy" tabs={tabs}>
            <TabPanel tab={tabs.map(tab => tab.key)}>
                {form('flex flex-col min-h-full', <>
                    <Form.Tab tab="revue">{revueFields}</Form.Tab>
                    <Form.Tab tab="groups">
                        <div className="flex flex-col gap-3">
                            <p className="m-0 text-base-content/80 max-w-[70ch]">
                                Kryss av gruppene revyen skal ha, og velg ordenen til hver av dem. Gruppene, både
                                komiteer og revyundergrupper, bør som regel migreres til den nye ordenen før de legges
                                inn i revyen. En gruppe kan også legges inn senere, fra revyens adminside.
                            </p>
                            <CreateRevueField
                                kind="revueGroupsAtOrders"
                                name="groups"
                                groups={groups}
                                // The order of a ticked group is a field of its row, which the schema's message for
                                // it stands at, so the list is placed under each group and shows that group's row.
                                renderOrder={group => <CreateRevueList name="groups" className="ml-7">
                                    <CreateRevueValues of={['groups.revueGroupId']}>
                                        {([revueGroupId]) => revueGroupId === group.id && <CreateRevueField
                                            kind="tickedRevueGroupOrder"
                                            name="groups.order"
                                            label="Orden"
                                            revueGroupId={group.id}
                                        />}
                                    </CreateRevueValues>
                                </CreateRevueList>}
                            />
                        </div>
                    </Form.Tab>
                </>)}
            </TabPanel>
        </Tabs>
    </div>
}

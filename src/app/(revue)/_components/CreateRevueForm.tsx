'use client'
import { CreateRevueSubmitter } from './RevueSubmitters'
import { defaultRevuePalette } from '@/app/(revue)/_lib/revueTheme'
import { Form } from '@/components/Form/Form'
import Tabs, { TabPanel } from '@/components/UI/Tabs'
import type { RevueCreatedOn } from './RevueSubmitters'
import type { RevueGroupsForNewRevue } from '@/services/revue/groups/types'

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

    const form = (className: string) => <Form.Form
        submitter={CreateRevueSubmitter}
        title="Ny revy"
        className={className}
        submitText="Legg til"
        closePopUpOnSuccess={closePopUpOnSuccess}
        refreshOnSuccess={on === 'admin'}
        navigateWith={on}
        defaultValues={{
            year: previousRevue ? previousRevue.year + 1 : new Date().getUTCFullYear(),
            ...defaultRevuePalette,
            themeSecret: true,
        }}
        props={{ groups }}
    />

    if (!groups?.groups.length) return form('min-w-[min(24rem,80vw)]')

    return <div className="min-w-[min(90vw,62rem)] h-[calc(100svh-10rem)]">
        <Tabs label="Ny revy" tabs={tabs}>
            <TabPanel tab={tabs.map(tab => tab.key)}>
                {form('flex flex-col min-h-full')}
            </TabPanel>
        </Tabs>
    </div>
}

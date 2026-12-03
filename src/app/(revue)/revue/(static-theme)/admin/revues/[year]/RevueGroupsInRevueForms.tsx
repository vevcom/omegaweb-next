'use client'
import {
    AddRevueGroupToRevueField,
    AddRevueGroupToRevueSubmitter,
    AddRevueGroupToRevueValues,
    RemoveRevueGroupFromRevueSubmitter,
} from './revueGroupsInRevueSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { groupTypesConfig } from '@/services/groups/constants'
import type { RevueGroupType } from '@/prisma-generated-pn-types'

type Group = { id: number, name: string, type: RevueGroupType, order: number }

type PropTypes = {
    revueId: number,
    groupsInRevue: Group[],
    /** Each with its own order, which the order to put it in at starts at. */
    groupsNotInRevue: Group[],
}

/** The groups of a revue with the orders whose members are the revue's, to put in and take out. */
export default function RevueGroupsInRevueForms({ revueId, groupsInRevue, groupsNotInRevue }: PropTypes) {
    const [first] = groupsNotInRevue

    return (
        <div className="flex flex-col gap-6">
            {groupsInRevue.length === 0
                ? <p className="m-0 text-base-content/80">Revyen har ingen grupper.</p>
                : <ul className="m-0 p-0 list-none flex flex-col">
                    {groupsInRevue.map(group => (
                        <li key={group.id} className="
                            flex items-center justify-between gap-4 py-2 border-t border-base-300
                            [&_form]:w-auto
                        ">
                            <span>
                                {group.name}
                                <span className="text-base-content/80">
                                    {' '}· {groupTypesConfig[group.type].name} · orden {group.order}
                                </span>
                            </span>
                            <RemoveRevueGroupFromRevueSubmitter
                                params={{ revueId, revueGroupId: group.id }}
                                submitColor="error"
                                submitButton={false}
                                refreshOnSuccess
                            >
                                <Form.SubmitButton
                                    className="w-24!"
                                    confirmation={{
                                        confirm: true,
                                        text: `Ta ${group.name} ut av revyen? Gruppen og medlemmene dens blir som de er.`,
                                    }}
                                >
                                    Ta ut
                                </Form.SubmitButton>
                            </RemoveRevueGroupFromRevueSubmitter>
                        </li>
                    ))}
                </ul>}
            {first && <AddRevueGroupToRevueSubmitter
                params={{ revueId }}
                title="Legg til gruppe"
                submitText="Legg til"
                defaultValues={{ revueGroupId: first.id, order: first.order }}
                refreshOnSuccess
            >
                <AddRevueGroupToRevueField
                    kind="select"
                    name="revueGroupId"
                    label="Gruppe"
                    options={groupsNotInRevue.map(group => ({
                        value: group.id,
                        label: `${group.name} (${groupTypesConfig[group.type].name.toLowerCase()})`,
                    }))}
                />
                <AddRevueGroupToRevueValues of={['revueGroupId']}>
                    {([revueGroupId]) => {
                        const picked = groupsNotInRevue.find(group => group.id === revueGroupId) ?? first
                        return <AddRevueGroupToRevueField
                            key={picked.id}
                            kind="revueGroupOrder"
                            name="order"
                            label="Orden"
                            revueGroupId={picked.id}
                            defaultOrder={picked.order}
                        />
                    }}
                </AddRevueGroupToRevueValues>
            </AddRevueGroupToRevueSubmitter>}
        </div>
    )
}

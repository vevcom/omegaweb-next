'use client'
import { AddRevueGroupToRevueSubmitter, RemoveRevueGroupFromRevueSubmitter } from './RevueGroupsInRevueSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { groupTypesConfig } from '@/services/groups/constants'
import type { RevueGroupOfRevue } from './RevueGroupsInRevueSubmitters'

type PropTypes = {
    revueId: number,
    groupsInRevue: RevueGroupOfRevue[],
    groupsNotInRevue: RevueGroupOfRevue[],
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
                            <Form.Form
                                submitter={Submitter.bind(RemoveRevueGroupFromRevueSubmitter, {
                                    params: { revueId, revueGroupId: group.id },
                                })}
                                submitText="Ta ut"
                                submitColor="error"
                                buttonClassName="w-24!"
                                confirmation={{
                                    confirm: true,
                                    text: `Ta ${group.name} ut av revyen? Gruppen og medlemmene dens blir som de er.`,
                                }}
                                refreshOnSuccess
                            />
                        </li>
                    ))}
                </ul>}
            {first && <Form.Form
                submitter={Submitter.bind(AddRevueGroupToRevueSubmitter, { params: { revueId } })}
                title="Legg til gruppe"
                submitText="Legg til"
                defaultValues={{ revueGroupId: first.id, order: first.order }}
                refreshOnSuccess
                props={{ groupsNotInRevue, first }}
            />}
        </div>
    )
}

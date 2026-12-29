'use client'
import { usePickText } from '#pickText'
import Button from '@/components/UI/Button'
import Checkbox from '@/components/UI/Checkbox'
import Dropdown from '@/components/UI/Dropdown'
import ModeSwitch from '@/components/UI/ModeSwitch'
import { SelectNumber } from '@/components/UI/Select'
import { useGroups } from '@/contexts/Groups'
import { flattenExpandedGroups } from '@/services/groups/flattenExpandedGroups'
import {
    describeMemberships,
    describeVisibility,
    groupNameOf,
    visibilityWarnings,
} from '@/components/Visibility/describeVisibility'
import { texts } from '@/components/Visibility/texts'
import { pickedGroupIds, withPickedGroups, withoutRepeats } from '@/components/Visibility/pickedGroups'
import { findGroup, orderOptions } from '@/lib/groups/groupOptions'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faPlus, faXmark } from '@fortawesome/free-solid-svg-icons'
import { useState } from 'react'
import type { DefaultMembershipRequirements } from '@/components/Visibility/pickedGroups'
import type { ExpandedGroup } from '@/services/groups/types'
import type { VisibilityCondition, VisibilityRequirement } from '@/services/visibility/types'
import type { GroupType } from '@/prisma-generated-pn-types'
import type { LanguageText } from '@/lib/languages'

type PropTypes = {
    /** Ends the sentence saying who gets in, such as "kan lese nyheten". */
    verb: LanguageText,
    /** What no requirements means here. Left out where that must not be offered, as for those administrating. */
    everyone?: LanguageText,
    defaultMembershipRequirements: DefaultMembershipRequirements,
    defaultValue?: VisibilityRequirement[],
    onChange: (requirements: VisibilityRequirement[]) => void,
}

const groupTypeNames: Record<GroupType, LanguageText> = {
    OMEGA_MEMBERSHIP_GROUP: texts.membership,
    CLASS: texts.class,
    COMMITTEE: texts.committee,
    INTEREST_GROUP: texts.interestGroup,
    STUDY_PROGRAMME: texts.studyProgramme,
    MANUAL_GROUP: texts.otherGroups,
    REVUE_SUB_GROUP: texts.revueSubGroup,
}
const ANY_ORDER = -1

const groupOptions = (groups: ExpandedGroup[]) => Object.entries(groupTypeNames).flatMap(([type, section]) => (
    groups
        .filter(group => group.groupType === type)
        .sort((first, second) => first.name.localeCompare(second.name, 'nb', { numeric: true }))
        .map(group => ({ value: group.id, label: group.name, key: group.id.toString(), section }))
))

function ConditionChip({ condition, groups, onChange, onRemove }: {
    condition: VisibilityCondition,
    groups: ExpandedGroup[],
    onChange: (condition: VisibilityCondition) => void,
    onRemove: () => void,
}) {
    const pickText = usePickText()
    const [choosing, setChoosing] = useState(false)
    const name = groupNameOf(condition, groups, pickText)

    return <li className="flex flex-col gap-1 min-w-0">
        <span className={`
            inline-flex items-center self-start max-w-full rounded-round border bg-base-200 text-s
            ${condition.order !== null ? 'border-dashed border-base-content/80' : 'border-base-300'}
        `}>
            <button
                type="button"
                title={pickText(texts.chooseMemberships)}
                aria-expanded={choosing}
                onClick={() => setChoosing(!choosing)}
                className="py-1 pl-3 pr-1 border-none bg-transparent text-base-content text-left cursor-pointer"
            >
                {name}
                <span className="text-base-content/80">{' · '}{describeMemberships(condition, pickText)}</span>
            </button>
            <button
                type="button"
                aria-label={pickText(texts.removeNamed(name))}
                onClick={onRemove}
                className="
                    flex items-center justify-center size-6 mr-1 border-none rounded-full bg-transparent
                    text-base-content/80 cursor-pointer
                    hover:text-error
                "
            >
                <FontAwesomeIcon icon={faXmark} />
            </button>
        </span>
        {choosing && <div className="flex flex-wrap items-center gap-x-3">
            <SelectNumber
                label={texts.order}
                value={condition.order ?? ANY_ORDER}
                options={[
                    { value: ANY_ORDER, label: texts.allOrders, key: 'any' },
                    ...orderOptions(findGroup(groups, condition.groupId)).reverse().map(option => ({
                        ...option,
                        label: texts.ofOrder(option.label),
                    })),
                ]}
                onChange={value => onChange({ ...condition, order: value === ANY_ORDER ? null : value })}
            />
            <Checkbox
                label={texts.onlyActive}
                checked={condition.onlyActive}
                onChange={event => onChange({ ...condition, onlyActive: event.target.checked })}
            />
            <Checkbox
                label={texts.onlyAdministrators}
                checked={condition.onlyAdmins}
                onChange={event => onChange({ ...condition, onlyAdmins: event.target.checked })}
            />
        </div>}
    </li>
}

/**
 * An editor for a single visibility matrix, which says who gets in as a sentence. A list here is a
 * requirement, so someone must be in one group of every list, and a group picked in one starts as
 * `defaultMembershipRequirements` says. It starts from `defaultValue` and tells `onChange` of each
 * change. Its inputs have no names, so the form it stands in holds only what `onChange` gives it.
 */
export default function VisibilityMatrixEditor(props: PropTypes) {
    const { verb, everyone, defaultMembershipRequirements } = props
    const pickText = usePickText()
    const [requirements, setRequirements] = useState<VisibilityRequirement[]>(props.defaultValue ?? [])
    const onChange = (changed: VisibilityRequirement[]) => {
        setRequirements(changed)
        props.onChange(changed)
    }
    const groups = flattenExpandedGroups(useGroups())

    const specific = requirements.length > 0 || everyone === undefined
    const lists = requirements.length > 0 || !specific ? requirements : [{ conditions: [] }]
    const setConditions = (listIndex: number, conditions: VisibilityCondition[]) => onChange(
        lists.map((list, index) => (index === listIndex ? { conditions } : list))
    )

    const unfinished = specific && lists.some(list => list.conditions.length === 0)
    // No requirements at all lets everyone in, so saying no one gets in would be wrong there.
    const nobody = requirements.some(list => list.conditions.length === 0)
    const sentence = unfinished
        ? pickText(texts.chooseAGroup)
        : `${describeVisibility({ requirements }, groups, pickText, { everyone })} ${pickText(verb)}.`

    return <div className="flex flex-col gap-2 w-full min-w-0">
        <p
            aria-live="polite"
            className={`
                m-0 py-2 px-3 rounded-inner font-medium
                ${unfinished ? 'bg-warning/15' : 'bg-primary/15'}
            `}
        >
            {nobody ? pickText(texts.nobodyYet) : sentence}
        </p>

        {everyone !== undefined && <ModeSwitch
            compact
            value={specific ? 'specific' : 'everyone'}
            onChange={mode => {
                if (mode === 'everyone') onChange([])
                if (mode === 'specific' && !specific) onChange([{ conditions: [] }])
            }}
            options={[
                { value: 'everyone', label: everyone },
                { value: 'specific', label: texts.certainGroups },
            ]}
        />}

        {specific && <>
            {lists.map((list, listIndex) => <div key={listIndex} className="flex flex-col gap-2 min-w-0">
                {listIndex > 0 && <span className="text-s text-base-content/80">{pickText(texts.and)}</span>}
                <div className="flex flex-col gap-2 p-3 rounded-inner border border-base-300">
                    <div className="flex justify-between gap-2">
                        <span className="text-s font-medium">
                            {pickText(list.conditions.length > 1 ? texts.mustBeInOneOf : texts.mustBeIn)}
                        </span>
                        {lists.length > 1 && <Button
                            type="button"
                            variant="text"
                            color="neutral"
                            onClick={() => onChange(lists.filter((_, index) => index !== listIndex))}
                        >
                            {texts.remove}
                        </Button>}
                    </div>
                    {list.conditions.length > 0 && <ul className="flex flex-wrap gap-2 m-0 p-0 list-none">
                        {list.conditions.map((condition, conditionIndex) => <ConditionChip
                            key={chipKey(list.conditions, conditionIndex)}
                            condition={condition}
                            groups={groups}
                            onChange={changed => setConditions(listIndex, withoutRepeats(
                                list.conditions.map((other, index) => (index === conditionIndex ? changed : other))
                            ))}
                            onRemove={() => setConditions(
                                listIndex,
                                list.conditions.filter((_, index) => index !== conditionIndex)
                            )}
                        />)}
                    </ul>}
                    <Dropdown
                        searchable
                        multiple
                        label={texts.addGroup}
                        options={groupOptions(groups)}
                        value={pickedGroupIds(list.conditions, groups, defaultMembershipRequirements)}
                        onChange={groupIds => setConditions(
                            listIndex,
                            withPickedGroups(list.conditions, groupIds, groups, defaultMembershipRequirements),
                        )}
                        className="max-w-none! mt-0!"
                    />
                </div>
            </div>)}
            {visibilityWarnings({ requirements: lists }, groups, pickText).map(warning => <p key={warning} className="
                m-0 py-2 px-3 rounded-inner bg-warning/15 text-s
            ">
                {warning}
            </p>)}
            <Button
                type="button"
                color="neutral"
                onClick={() => onChange([...lists, { conditions: [] }])}
                className="self-start m-0! py-1! px-3! text-s!"
            >
                <FontAwesomeIcon icon={faPlus} /> {pickText(texts.mustAlsoBeIn)}
            </Button>
        </>}
    </div>
}

/** A chip keeps its key when what it says is changed, so the select in it stays open with the focus. */
function chipKey(conditions: VisibilityCondition[], index: number) {
    const { groupId } = conditions[index]
    return `${groupId}-${conditions.slice(0, index).filter(other => other.groupId === groupId).length}`
}

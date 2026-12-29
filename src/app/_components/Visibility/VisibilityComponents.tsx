'use client'
import { texts } from './texts'
import { describeVisibility } from './describeVisibility'
import { visibilityKind } from './VisibilityKinds'
import VisibilityMatrixEditor from './VisibilityMatrixEditor/VisibilityMatrixEditor'
import { UpdateAdminLevelSubmitter, UpdateRegularLevelSubmitter } from './DoubleLevelVisibilityForms'
import { UpdateVisibilitySubmitter } from './VisibilityForm'
import { usePickText } from '#pickText'
import { Form as DeclaredForm } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import PickedText from '@/components/UI/PickedText'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import useFlatGroups from '@/hooks/useFlatGroups'
import { changedInEachLanguage, joinTexts } from '@/lib/languages'
import type { LevelWording } from './DoubleLevelVisibilityForms'
import type { VisibilityWording } from './VisibilityKinds'
import type { ExpandedGroup } from '@/services/groups/types'
import type { doubleLevelVisibilityContract, visibilityContract } from '@/services/visibility/contract'
import type { LanguageText, PickText } from '@/lib/languages'
import type { ReactNode } from 'react'
import type { DoubleLevelVisibilityMatrix, VisibilityMatrix, VisibilityRequirement } from '@/services/visibility/types'

type FieldProps = {
    defaultValue?: VisibilityRequirement[],
    onChange: (requirements: VisibilityRequirement[]) => void,
}

const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/**
 * The UI of one visibility an owner has, with its wording, so that the form that creates the owner,
 * the one that changes it and the text describing it cannot say different things. An owner calls it
 * once, in a file of its own beside its pages, and its components import the result.
 *
 * `verb` ends the sentence saying who passes, such as "kan lese nyheten", and `everyone` says what no
 * requirements means, left out where that must not be offered, as for those administrating.
 * `defaultMembershipRequirements` is what a group picked in the editor starts as, by its type:
 * `regularDefaultMembershipRequirements` for a visibility of who sees or signs up, and
 * `adminDefaultMembershipRequirements` otherwise.
 *
 * `capabilities` binds the owner's client capabilities of `visibilityContract` with the owner's
 * implementation params and the matrix, and is left out where nothing saves the visibility on its own.
 *
 * `kind` is the editor as a kind of a declared form, which carries `question` as its label, and
 * `Field` the editor alone, for a kind of a form's own, as the notification form's audience. `Form`,
 * which only a factory given `capabilities` has, saves the visibility on its own and shows what it is
 * given as children above the editor. `Description` and `describe` say who passes, and `question` asks it,
 * which `heading` is ready to show.
 */
export function implementVisibilityUI(wording: VisibilityWording & { capabilities?: undefined }): VisibilityWordingUI
export function implementVisibilityUI<ImplementationParams>(
    given: VisibilityWording & { capabilities: CapabilitiesOfVisibility<ImplementationParams> },
): VisibilityUI<ImplementationParams>
export function implementVisibilityUI<ImplementationParams>(
    { verb, everyone, defaultMembershipRequirements, capabilities }: VisibilityWording & {
        capabilities?: CapabilitiesOfVisibility<ImplementationParams>,
    },
): VisibilityWordingUI | VisibilityUI<ImplementationParams> {
    const question = joinTexts([texts.who, changedInEachLanguage(verb, written => `${written}?`)], ' ')
    const describe = (visibility: VisibilityMatrix, groups: ExpandedGroup[], pickText: PickText) => (
        describeVisibility(visibility, groups, pickText, { everyone })
    )

    function Field(props: FieldProps) {
        return <VisibilityMatrixEditor
            {...props}
            verb={verb}
            everyone={everyone}
            defaultMembershipRequirements={defaultMembershipRequirements}
        />
    }

    function Description({ visibility }: { visibility: VisibilityMatrix }) {
        return describe(visibility, useFlatGroups(), usePickText())
    }

    const wordingUI = {
        kind: visibilityKind({ verb, everyone, defaultMembershipRequirements, heading: question }),
        Field,
        Description,
        describe,
        question,
        heading: <PickedText>{question}</PickedText>,
        label: changedInEachLanguage(verb, capitalized),
    } as const

    if (!capabilities) return wordingUI

    const Form = (
        { visibility, visibilityId, implementationParams, children }: VisibilityFormProps<ImplementationParams>,
    ) => {
        const submitter = Submitter.setCapability(
            UpdateVisibilitySubmitter,
            ClientCapabilities.under(capabilities(implementationParams, visibility), 'update'),
        )
        return <DeclaredForm.Form
            submitter={Submitter.bind(submitter, { params: { visibilityId } })}
            defaultValues={{ requirements: visibility.requirements }}
            className="flex flex-col gap-[0.5em] w-auto! min-w-[350px]"
            submitText={texts.save}
            submitColor="success"
            refreshOnSuccess
            props={{ wording: { verb, everyone, defaultMembershipRequirements, heading: question }, above: children }}
        />
    }

    return { ...wordingUI, Form }
}

/**
 * The UI of an owner's double level visibility, given the wording of each level and `capabilities`, which
 * binds the owner's client capabilities of `doubleLevelVisibilityContract` with the owner's implementation
 * params and the matrix. `regular` and `admin` are each what `implementVisibilityUI` gives for a wording,
 * and `Description` is both in words. `kinds` are those of a form that creates the owner: every kind, and
 * each level's as `adminVisibility` and `regularVisibility`. `Forms` is both levels to change and `Allowed`
 * is shown to those who may change either level, such as the button of a pop-up of `Forms`.
 */
export function implementDoubleLevelVisibilityUI<ImplementationParams>({ capabilities, regular, admin }: {
    capabilities: CapabilitiesOfDoubleLevelVisibility<ImplementationParams>,
    regular: LevelWording,
    admin: LevelWording,
}): DoubleLevelVisibilityUI<ImplementationParams> {
    const levels = {
        regular: implementVisibilityUI(regular),
        admin: implementVisibilityUI(admin),
    }
    const kinds = {
        ...DeclaredForm.kinds,
        adminVisibility: levels.admin.kind,
        regularVisibility: levels.regular.kind,
    }

    return { ...levels, kinds, Forms, Allowed, Description } as const

    function Description({ doubleLevelVisibility }: { doubleLevelVisibility: DoubleLevelVisibilityMatrix }) {
        const pickText = usePickText()
        const groups = useFlatGroups()
        const inWords = ({ label, describe }: VisibilityWordingUI, visibility: VisibilityMatrix) => (
            `${pickText(label)}: ${describe(visibility, groups, pickText)}`
        )
        return <p className="flex flex-col gap-[0.2em] mt-[0.5em] text-s opacity-85">
            <span>{inWords(levels.regular, doubleLevelVisibility.regularLevel)}</span>
            <span>{inWords(levels.admin, doubleLevelVisibility.adminLevel)}</span>
        </p>
    }

    function Forms({
        doubleLevelVisibility,
        implementationParams,
        visibilityIds,
    }: DoubleLevelVisibilityFormsProps<ImplementationParams>) {
        const { regularLevel, adminLevel } = implementedLevels(capabilities(implementationParams, doubleLevelVisibility))
        return <>
            <DeclaredForm.Form
                className="flex flex-col gap-2 w-auto! min-w-[350px]"
                submitText={texts.save}
                submitColor="success"
                refreshOnSuccess
                submitter={Submitter.bind(regularLevel, { params: { visibilityId: visibilityIds.regular } })}
                defaultValues={{ requirements: doubleLevelVisibility.regularLevel.requirements }}
                props={{ wording: { ...regular, heading: levels.regular.question } }}
            />
            <DeclaredForm.Form
                className="flex flex-col gap-2 w-auto! min-w-[350px]"
                submitText={texts.save}
                submitColor="success"
                refreshOnSuccess
                submitter={Submitter.bind(adminLevel, { params: { visibilityId: visibilityIds.admin } })}
                defaultValues={{ requirements: doubleLevelVisibility.adminLevel.requirements }}
                props={{ wording: { ...admin, heading: levels.admin.question } }}
            />
        </>
    }

    function Allowed({
        doubleLevelVisibility,
        implementationParams,
        fallback,
        children,
    }: DoubleLevelVisibilityAllowedProps<ImplementationParams>) {
        const { regularLevel, adminLevel } = implementedLevels(capabilities(implementationParams, doubleLevelVisibility))
        return <DeclaredForm.Allowed
            anyOf={[regularLevel, adminLevel]}
            fallback={fallback}
        >
            {children}
        </DeclaredForm.Allowed>
    }
}

type VisibilityWordingUI = {
    readonly kind: ReturnType<typeof visibilityKind>,
    readonly Field: (props: FieldProps) => ReactNode,
    readonly Description: (props: { visibility: VisibilityMatrix }) => ReactNode,
    readonly describe: (visibility: VisibilityMatrix, groups: ExpandedGroup[], pickText: PickText) => string,
    readonly question: LanguageText,
    readonly heading: ReactNode,
    readonly label: LanguageText,
}

type VisibilityUI<ImplementationParams> = VisibilityWordingUI & {
    readonly Form: (props: VisibilityFormProps<ImplementationParams>) => ReactNode,
}

type CapabilitiesOfVisibility<ImplementationParams> = (
    implementationParams: ImplementationParams,
    visibility: VisibilityMatrix,
) => ClientCapabilities.Of<typeof visibilityContract, 'update'>

type VisibilityFormProps<ImplementationParams> = {
    visibility: VisibilityMatrix,
    visibilityId: number,
    implementationParams: ImplementationParams,
    children?: ReactNode,
}

type DoubleLevelVisibilityUI<ImplementationParams> = {
    readonly regular: VisibilityWordingUI,
    readonly admin: VisibilityWordingUI,
    readonly kinds: typeof DeclaredForm.kinds & {
        readonly adminVisibility: ReturnType<typeof visibilityKind>,
        readonly regularVisibility: ReturnType<typeof visibilityKind>,
    },
    readonly Forms: (props: DoubleLevelVisibilityFormsProps<ImplementationParams>) => ReactNode,
    readonly Allowed: (props: DoubleLevelVisibilityAllowedProps<ImplementationParams>) => ReactNode,
    readonly Description: (props: { doubleLevelVisibility: DoubleLevelVisibilityMatrix }) => ReactNode,
}

type DoubleLevelVisibilityCapabilities = ClientCapabilities.Of<
    typeof doubleLevelVisibilityContract,
    'updateRegularLevel' | 'updateAdminLevel'
>

type CapabilitiesOfDoubleLevelVisibility<ImplementationParams> = (
    implementationParams: ImplementationParams,
    visibility: DoubleLevelVisibilityMatrix,
) => DoubleLevelVisibilityCapabilities

type DoubleLevelVisibilityFormsProps<ImplementationParams> = {
    doubleLevelVisibility: DoubleLevelVisibilityMatrix,
    implementationParams: ImplementationParams,
    visibilityIds: { regular: number, admin: number },
}

type DoubleLevelVisibilityAllowedProps<ImplementationParams> = {
    doubleLevelVisibility: DoubleLevelVisibilityMatrix,
    implementationParams: ImplementationParams,
    fallback?: ReactNode,
    children: ReactNode,
}

function implementedLevels(capabilities: DoubleLevelVisibilityCapabilities) {
    return {
        regularLevel: Submitter.setCapability(
            UpdateRegularLevelSubmitter,
            ClientCapabilities.under(capabilities, 'updateRegularLevel'),
        ),
        adminLevel: Submitter.setCapability(
            UpdateAdminLevelSubmitter,
            ClientCapabilities.under(capabilities, 'updateAdminLevel'),
        ),
    }
}

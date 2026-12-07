'use client'
import HighlightFields from './HighlightFields'
import { Form } from '@/components/Form/Declared/BoundForm'
import { careerFrontpageHighlightCapabilities } from '@/capabilities/careers/frontpage/highlights/capabilities'
import type {
    CareerFrontpageHighlightTargets,
    ExpandedCareerFrontpageHighlight,
} from '@/services/careers/frontpage/highlights/types'

type HighlightProps = {
    targets: CareerFrontpageHighlightTargets,
    highlight?: ExpandedCareerFrontpageHighlight,
}

const createHighlightConfig = { capability: careerFrontpageHighlightCapabilities.create }

/** What the fields of a highlight are given, which the update form's members fit too. */
export type HighlightBody = Form.BodyOf<typeof createHighlightConfig, HighlightProps>

export const CreateHighlightSubmitter = Form.Submitter(
    createHighlightConfig,
    members => (props: HighlightProps) => <HighlightFields members={members} props={props} />,
)

export const UpdateHighlightSubmitter = Form.Submitter(
    { capability: careerFrontpageHighlightCapabilities.update },
    members => (props: HighlightProps) => <HighlightFields members={members} props={props} />,
)

export const DestroyHighlightSubmitter = Form.Submitter({
    capability: careerFrontpageHighlightCapabilities.destroy,
})

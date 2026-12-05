'use client'
import HighlightFields from './HighlightFields'
import { Form } from '@/components/Form/Declared/Form'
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

/** What the fields of a highlight are given: the create form's field, which the update's fits, since they take alike. */
export type HighlightBody = {
    members: Pick<Form.BodyOf<typeof createHighlightConfig>['members'], 'Field'>,
    props: HighlightProps,
}

export const CreateHighlightSubmitter = Form.NewSubmitter(
    createHighlightConfig,
    members => (props: HighlightProps) => <HighlightFields members={members} props={props} />,
)

export const UpdateHighlightSubmitter = Form.NewSubmitter(
    { capability: careerFrontpageHighlightCapabilities.update },
    members => (props: HighlightProps) => <HighlightFields members={members} props={props} />,
)

export const DestroyHighlightSubmitter = Form.NewSubmitter({
    capability: careerFrontpageHighlightCapabilities.destroy,
})

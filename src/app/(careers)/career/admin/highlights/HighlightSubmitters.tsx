'use client'
import HighlightFields from './HighlightFields'
import { Submitter } from '@/components/Submitter/Submitter'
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
export type HighlightBody = Submitter.BodyOf<typeof createHighlightConfig, HighlightProps>

export const CreateHighlightSubmitter = Submitter.fromCapability(
    createHighlightConfig,
    members => (props: HighlightProps) => <HighlightFields members={members} props={props} />,
)

export const UpdateHighlightSubmitter = Submitter.fromCapability(
    { capability: careerFrontpageHighlightCapabilities.update },
    members => (props: HighlightProps) => <HighlightFields members={members} props={props} />,
)

export const DestroyHighlightSubmitter = Submitter.fromCapability({
    capability: careerFrontpageHighlightCapabilities.destroy,
})

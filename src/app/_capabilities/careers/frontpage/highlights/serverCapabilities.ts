import '@ow-server-only'
import { careerFrontpageHighlightCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { careerFrontpageHighlightOperations } from '@/services/careers/frontpage/highlights/operations'

export const careerFrontpageHighlightServerCapabilities = ServerCapabilities.from(
    careerFrontpageHighlightCapabilities,
    careerFrontpageHighlightOperations,
)

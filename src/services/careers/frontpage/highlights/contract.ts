import { careerFrontpageHighlightDataFieldSchemas, careerFrontpageHighlightParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { eventViewer } from '@/services/events/auth'
import { defineContract } from '@/services/serviceContract'

const highlight = careerFrontpageHighlightDataFieldSchemas.pick({
    eventId: true,
    jobAdId: true,
    start: true,
    end: true,
}).refine(data => data.start < data.end, { message: 'Fremhevingen må starte før den slutter', path: ['end'] })

const id = careerFrontpageHighlightParamsFieldSchemas.pick({
    id: true,
})

export const careerFrontpageHighlightContract = defineContract('careerFrontpageHighlights', {
    create: {
        data: highlight,
        authorizer: Require.permission('CAREER_FRONTPAGE_HIGHLIGHT_ADMIN'),
    },
    // Everyone reads the highlights, but only of what the event and job ad pages would let them open.
    readCurrent: {
        authorizer: Require.filter(({ session }) => ({
            seesEventsAs: eventViewer(session),
            seesJobAds: session.permissions.includes('JOBAD_USE'),
        })),
    },
    readMany: {
        authorizer: Require.permission('CAREER_FRONTPAGE_HIGHLIGHT_ADMIN'),
    },
    readTargets: {
        authorizer: Require.permission('CAREER_FRONTPAGE_HIGHLIGHT_ADMIN'),
    },
    update: {
        params: id,
        data: highlight,
        authorizer: Require.permission('CAREER_FRONTPAGE_HIGHLIGHT_ADMIN'),
    },
    destroy: {
        params: id,
        authorizer: Require.permission('CAREER_FRONTPAGE_HIGHLIGHT_ADMIN'),
    },
})

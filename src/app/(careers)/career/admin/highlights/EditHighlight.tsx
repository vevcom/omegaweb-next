'use client'
import { DestroyHighlightSubmitter, UpdateHighlightSubmitter } from './HighlightSubmitters'
import { texts } from './texts'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { buttonClassName } from '@/components/UI/buttonClassName'
import PopUp from '@/components/PopUp/PopUp'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faPencil } from '@fortawesome/free-solid-svg-icons'
import type {
    CareerFrontpageHighlightTargets,
    ExpandedCareerFrontpageHighlight,
} from '@/services/careers/frontpage/highlights/types'

type PropTypes = {
    highlight: ExpandedCareerFrontpageHighlight,
    targets: CareerFrontpageHighlightTargets,
    name: string,
}

export default function EditHighlight({ highlight, targets, name }: PropTypes) {
    const popUpKey = `EditCareerFrontpageHighlight${highlight.id}`
    return (
        <PopUp
            popUpKey={popUpKey}
            showButtonClass={buttonClassName({
                variant: 'icon',
                color: 'neutral',
                className: 'bg-base-300! rounded-full!',
            })}
            showButtonContent={<FontAwesomeIcon icon={faPencil} />}
            ariaLabel={texts.edit(name)}
        >
            <div className="flex flex-col gap-8 min-w-[min(24rem,80vw)]">
                <Form.Form
                    submitter={Submitter.bind(UpdateHighlightSubmitter, { params: { id: highlight.id } })}
                    props={{ targets, highlight }}
                    defaultValues={{
                        eventId: highlight.event?.id ?? null,
                        jobAdId: highlight.jobAd?.id ?? null,
                        start: highlight.start,
                        end: highlight.end,
                    }}
                    title={texts.editHighlight}
                    submitText={texts.save}
                    refreshOnSuccess
                    closePopUpOnSuccess={popUpKey}
                />
                <Form.Form
                    submitter={Submitter.bind(DestroyHighlightSubmitter, { params: { id: highlight.id } })}
                    submitText={texts.removeHighlight}
                    submitColor="error"
                    refreshOnSuccess
                    closePopUpOnSuccess={popUpKey}
                    confirmation={{
                        confirm: true,
                        text: `Vil du fjerne fremhevingen av ${name}?`,
                    }}
                />
            </div>
        </PopUp>
    )
}

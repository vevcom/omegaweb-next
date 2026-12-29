export type Feedback = {
    status: 'EMPTY' | 'ERROR' | 'SUCCESS' | 'WAITING',
    text: string,
}

/** The outcome of the last read. A success that ends the reading is told without its colour. */
export default function ScanFeedback({ feedback, singleRead }: { feedback: Feedback, singleRead: boolean }) {
    return (
        <div className={`
            w-full h-[3rem] rounded-[calc(3*var(--rounding))] text-l content-center text-center
            ${(feedback.status === 'SUCCESS' && !singleRead) ? 'bg-success text-success-content' : ''}
            ${feedback.status === 'ERROR' ? 'bg-error text-error-content' : ''}
            ${feedback.status === 'WAITING' ? 'bg-warning text-warning-content' : ''}
        `} >
            <span>{feedback.text}</span>
        </div>
    )
}

import { displayDate } from '@/lib/dates/displayDate'

type PropTypes = {
    date: Date
    includeTime?: boolean
    includeSeconds?: boolean
}

/** A date as `displayDate` writes it, in Oslo's time for every reader. */
export default function DateDisplay({ date, includeTime = true, includeSeconds = true }: PropTypes) {
    return displayDate(date, includeTime, includeSeconds)
}

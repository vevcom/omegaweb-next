import { unitInWords } from './unitInWords'

/** A number of minutes in Norwegian, in hours where they are whole: "24 timer", "1 time", "90 minutter". */
export function minutesInWords(minutes: number) {
    return minutes % 60 === 0 ? unitInWords(minutes / 60, 'hour') : unitInWords(minutes, 'minute')
}

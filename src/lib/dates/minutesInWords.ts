/** A number of minutes in Norwegian, in hours where they are whole: "24 timer", "1 time", "90 minutter". */
export function minutesInWords(minutes: number) {
    const wholeHours = minutes % 60 === 0
    return new Intl.NumberFormat('nb', {
        style: 'unit',
        unit: wholeHours ? 'hour' : 'minute',
        unitDisplay: 'long',
    }).format(wholeHours ? minutes / 60 : minutes)
}

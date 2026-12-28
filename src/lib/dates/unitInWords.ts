/** A count of a unit of time in Norwegian: "1 time", "24 timer". Not for days, which `Intl` calls "døgn". */
export function unitInWords(count: number, unit: 'hour' | 'minute' | 'second') {
    return new Intl.NumberFormat('nb', { style: 'unit', unit, unitDisplay: 'long' }).format(count)
}

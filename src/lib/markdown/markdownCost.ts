/**
 * What a markdown may hold before it is parsed, counted in one pass over the text, where the parser's time grows
 * faster than the markdown: in the lines of one block and in how deep one line nests. The limits lower what a
 * render can cost and do not bound it, since markdown within them can still take more than a minute.
 */
export type MarkdownLimits = {
    /** Characters in all. */
    length: number,
    /** Lines in all. */
    lines: number,
    /** Lines of one block: lines with no blank line between them, such as a paragraph or a tight list. */
    linesInBlock: number,
    /**
     * How deep a line with a marker of a list or a quote nests: its markers, such as `> - > a`, and one for every
     * two columns of whitespace among them, since a list nests by indentation. A line with no marker opens
     * nothing, so indented code is not counted.
     */
    depth: number,
    /** Markers of lists and quotes before the text of one line. */
    markersOnLine: number,
}

// A row of three or more `-`, `*` or `_`, which may have spaces between them, is a rule and not a list.
const thematicBreak = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/

// A fence of backticks has no backtick after it. A fence closes on one of the same kind at least as long.
const openingFence = /^(`{3,}(?=[^`]*$)|~{3,})/
const closingFence = /^(`{3,}|~{3,})[ \t]*$/
// A list item's marker before a fence. An ordered one only when it is 1: another number opens an item only where no
// paragraph goes before it, which one line does not tell, so a fence in such an item is not seen.
const listMarkerBeforeFence = /^ {0,3}(?:[-*+]|0{0,8}1[.)]) {1,4}(?=[`~])/

/** Why a markdown costs more to render than the limits let it, said to whoever wrote it, or null when it does not. */
export function costlyMarkdownIssue(markdown: string, limits: MarkdownLimits): string | null {
    if (markdown.length > limits.length) {
        return `Teksten er for lang: den kan ha høyst ${limits.length} tegn. Del den opp i flere avsnitt.`
    }
    const lines = markdown.split(/\r\n|\r|\n/)
    if (lines.length > limits.lines) {
        return `Teksten har for mange linjer: den kan ha høyst ${limits.lines}. Del den opp i flere avsnitt.`
    }
    let linesInBlock = 0
    let openFence: { fence: string, quotes: number, itemIndentation: number } | undefined
    for (const line of lines) {
        if (/^[ \t]*$/.test(line)) {
            linesInBlock = 0
            if (openFence?.quotes) openFence = undefined
            continue
        }
        if (++linesInBlock > limits.linesInBlock) {
            return `Et avsnitt, en liste eller et sitat har for mange linjer: høyst ${limits.linesInBlock}. `
                + 'Del det opp i flere avsnitt, eller avslutt listen og begynn en ny.'
        }
        // What a fenced code block holds is its text, and opens no list or quote. A line without the quotes the
        // fence was opened in, also a blank one, ends their quote and so the fence, and so does one that is not
        // blank after them and is indented less than the text of the list item it was opened in.
        const quoteEnds = quoteMarkerEnds(line)
        if (openFence && quoteEnds.length > openFence.quotes) {
            const { columns, text } = indentationFrom(line, quoteEnds[openFence.quotes])
            if (!text || columns >= openFence.itemIndentation) {
                const closing = columns - openFence.itemIndentation <= 3 ? closingFence.exec(text)?.[1] : undefined
                if (closing?.startsWith(openFence.fence)) openFence = undefined
                continue
            }
        }
        const quotesEnd = quoteEnds[quoteEnds.length - 1]
        const itemIndentation = listMarkerBeforeFence.exec(line.slice(quotesEnd))?.[0].length ?? 0
        const opening = indentationFrom(line, quotesEnd + itemIndentation)
        const fence = opening.columns <= 3 ? openingFence.exec(opening.text)?.[1] : undefined
        openFence = fence ? { fence, quotes: quoteEnds.length - 1, itemIndentation } : undefined
        if (thematicBreak.test(line)) continue
        const { indentation, markers } = containerPrefix(line)
        if (markers && (markers + Math.floor(indentation / 2) > limits.depth || markers > limits.markersOnLine)) {
            return 'En liste eller et sitat ligger for dypt inne i andre lister og sitater. '
                + 'Gjør det grunnere, for eksempel ved å flytte det ut ett nivå.'
        }
    }
    return null
}

/**
 * Where a line's text begins after none, one and each further quote marker it starts with. A quote marker is `>`
 * after at most three spaces, with the one space after it.
 */
function quoteMarkerEnds(line: string) {
    const ends = [0]
    let position = 0
    let spaces = 0
    while (position < line.length) {
        if (line[position] === ' ' && spaces < 3) {
            spaces++
            position++
        } else if (line[position] === '>') {
            position += line[position + 1] === ' ' ? 2 : 1
            ends.push(position)
            spaces = 0
        } else {
            break
        }
    }
    return ends
}

/**
 * The columns of whitespace a line has from where its quotes end, and the text after it. A tab reaches the next
 * fourth column of the line, and a tab right after a quote marker gives one of its columns to the marker.
 */
function indentationFrom(line: string, start: number) {
    let column = start
    let position = start
    for (; line[position] === ' ' || line[position] === '\t'; position++) {
        column += line[position] === '\t' ? 4 - column % 4 : 1
    }
    const takenByQuoteMarker = line[start - 1] === '>' && line[start] === '\t' ? 1 : 0
    return { columns: column - start - takenByQuoteMarker, text: line.slice(position) }
}

/** The whitespace and the markers of lists and quotes a line starts with, which say how deep it nests. */
function containerPrefix(line: string) {
    let indentation = 0
    let markers = 0
    let position = 0
    while (position < line.length) {
        const character = line[position]
        if (character === ' ') {
            indentation++
            position++
        } else if (character === '\t') {
            indentation += 4 - indentation % 4
            position++
        } else if (character === '>') {
            markers++
            position++
        } else {
            const marker = /^(?:[-*+]|\d{1,9}[.)])(?=[ \t]|$)/.exec(line.slice(position, position + 11))
            if (!marker) break
            markers++
            position += marker[0].length
        }
    }
    return { indentation, markers }
}

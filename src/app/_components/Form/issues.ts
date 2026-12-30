import { isAtOrBelow, isBelow, listAt, readPath, withEntry, without } from './paths'
import type { FormValues } from './formStore'
import type { ByPath } from './paths'
import type { ErrorMessage } from '@/services/error'

/** The fields mounted, by how many are at each path. */
type MountedFields = {
    /** Those that take the issues at their path and below it. */
    below: ByPath<number>,
    /** The lists, which take only those at their own. */
    own: ByPath<number>,
    /** The key of a row that names it in an issue shown above its list, by the path of the list. */
    rowNames: ByPath<string>,
}

/** Each issue at the mounted field it names, and with the general ones when it names none such. */
export function placed<Issue extends ErrorMessage>(issues: Issue[], fields: MountedFields) {
    const byField = new Map<string, Issue[]>()
    const general: Issue[] = []
    issues.forEach(issue => {
        const path = fieldOf(issue, fields)
        if (path === undefined) general.push(issue)
        else byField.set(path, [...byField.get(path) ?? [], issue])
    })
    return { byField, general }
}

/**
 * The issue as the field at `path` shows it: named by the rows it is about of the lists below the field that name their
 * rows, where such a list has more than one, as `VIP: Kvoten må ha et navn`.
 */
export function namedByRows<Issue extends ErrorMessage>(
    issue: Issue,
    path: string,
    { rowNames }: MountedFields,
    values: FormValues,
): Issue {
    const issuePath = pathOf(issue)
    const names = Array.from(rowNames)
        .filter(([listPath]) => isAtOrBelow(listPath, path) && isBelow(issuePath, listPath))
        .sort(([one], [other]) => one.length - other.length)
        .flatMap(([listPath, key]) => {
            const [position] = issuePath.slice(listPath.length + 1).split('.')
            const name = readPath(values, `${listPath}.${position}.${key}`)
            return listAt(values, listPath).length > 1 && typeof name === 'string' ? [name] : []
        })
    return names.length > 0 ? { ...issue, message: `${names.join(', ')}: ${issue.message}` } : issue
}

export function withIssuesAt<Issue>(shown: ByPath<Issue[]>, path: string, issues: Issue[]) {
    return issues.length > 0 ? withEntry(shown, path, issues) : without(shown, at => at === path)
}

export function sameIssues<Issue extends ErrorMessage>(
    left: Issue[],
    right: Issue[],
    same: (one: Issue, other: Issue) => boolean = () => true,
) {
    return left.length === right.length && left.every((issue, index) => (
        issue.message === right[index].message
        && issue.path?.join('.') === right[index].path?.join('.')
        && same(issue, right[index])
    ))
}

/** The field with the longest path that begins the issue's path. */
function fieldOf(issue: ErrorMessage, { below, own }: MountedFields) {
    const issuePath = pathOf(issue)
    if (issuePath === '') return undefined
    if (own.has(issuePath)) return issuePath
    return Array.from(below.keys())
        .filter(path => isAtOrBelow(issuePath, path))
        .sort((one, other) => other.length - one.length)
        .at(0)
}

function pathOf(issue: ErrorMessage) {
    return issue.path?.join('.') ?? ''
}

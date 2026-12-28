import { tablesOfQuery } from '@/prisma/tableWatch/tablesOfQuery'
import { seeTablesRead, seeTablesWritten, TablesSeen } from '@/prisma/tableWatch/watch'
import { tableMap } from '@/prisma-generated-table-map'
import type { TablesOfQuery } from '@/prisma/tableWatch/tablesOfQuery'
import type { SqlMiddleware } from '@prisma/orm-postgres/family-runtime'

type ActivityContext = NonNullable<Parameters<NonNullable<SqlMiddleware['activityEnded']>>[2]['parent']>

const modelOfTable = new Map(Object.entries(tableMap).map(([model, { table }]) => [table, model]))

/** By transaction, while it is under way. */
const writtenIn = new WeakMap<ActivityContext, TablesSeen>()

/**
 * Tells the table watch of the statements of Prisma 8: what each reads before it is sent, and what it wrote once others
 * see it, which in a transaction is when that has ended. Prisma 8 opens one of its own for a write of several statements.
 */
export const tableWatchOfPrisma8: SqlMiddleware = {
    name: 'tableWatch',
    familyId: 'sql',
    activityStarted(activity) {
        if (activity.kind === 'statement') {
            seeTablesRead(tablesOfStatement(astOf(activity.plan), activity.returns).read)
        }
        return Promise.resolve()
    },
    async activityEnded(activity, _result, context) {
        if (activity.kind === 'transaction' && !context.inTransaction()) {
            const written = writtenIn.get(context)
            if (written) await seeTablesWritten(written.tables)
        }
        if (activity.kind !== 'statement') return

        const ast = astOf(activity.plan)
        if (field(ast, 'kind') === 'select') return
        const { written } = tablesOfStatement(ast, activity.returns)
        if (context.inTransaction()) writtenInTransactionOf(context).add(written)
        else await seeTablesWritten(written)
    },
}

/** Raw SQL names no table, and is taken to write only when it returns no rows, as that of Prisma 7 is. */
export function tablesOfStatement(ast: unknown, returns: string): TablesOfQuery {
    const kind = field(ast, 'kind')
    const seen = new TablesSeen()
    addTablesNamedIn(ast, seen)
    const read = seen.tables
    if (kind === 'select') return { read, written: new Set() }

    const table = field(field(ast, 'table'), 'name')
    const model = typeof table === 'string' ? modelOfTable.get(table) : undefined
    if (typeof table === 'string' && kind === 'insert') return { read, written: new Set([table]) }
    if (model && kind === 'delete') return { read, written: tablesOfQuery(model, 'deleteMany', {}).written }
    if (model && kind === 'update') {
        return { read, written: tablesOfQuery(model, 'updateMany', { data: field(ast, 'set') }).written }
    }
    return { read: 'unknown', written: returns === 'rows' ? new Set() : 'unknown' }
}

/** Those that name no table. A value sent in is also one, whatever it holds. */
const leaves: ReadonlySet<unknown> = new Set(['column-ref', 'param-ref', 'literal'])

/** What may read tables it does not name in the tree: a fragment of raw SQL, and a function of the database. */
const opaque: ReadonlySet<unknown> = new Set(['raw-expr', 'function-source'])

/** Every table a statement names, at any depth: what it selects from, joins, and asks of in a subquery. */
function addTablesNamedIn(node: unknown, tables: TablesSeen) {
    if (typeof node !== 'object' || node === null) return
    const kind = field(node, 'kind')
    if (leaves.has(kind)) return
    if (opaque.has(kind)) tables.add('unknown')
    if (kind === 'table-source') {
        const name = field(node, 'name')
        if (typeof name === 'string') tables.add(new Set([name]))
        return
    }
    for (const child of Object.values(node)) addTablesNamedIn(child, tables)
}

/** Of the outermost transaction, since the ones inside it are only savepoints. */
function writtenInTransactionOf(context: ActivityContext): TablesSeen {
    if (context.inTransaction() && context.parent) return writtenInTransactionOf(context.parent)
    const written = writtenIn.get(context) ?? new TablesSeen()
    writtenIn.set(context, written)
    return written
}

function astOf(plan: object) {
    return field(plan, 'ast')
}

function field(node: unknown, key: string): unknown {
    return typeof node === 'object' && node !== null && key in node ? Reflect.get(node, key) : undefined
}

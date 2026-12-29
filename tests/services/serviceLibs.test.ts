import { describe, expect, test } from '@jest/globals'
import ts from 'typescript'
import { readFileSync, readdirSync } from 'node:fs'
import { builtinModules } from 'node:module'
import { basename, join, relative } from 'node:path'

const root = process.cwd()
const compilerOptions = readCompilerOptions()

/** The packages known to run in a browser, as they are imported. Add one only after a look at what it needs. */
const browserPackages = [
    'zod',
    // The `notFound` of an address that does not parse.
    'next/navigation',
    // What the browser build of the Prisma client, @/prisma-generated-pn-types, runs on.
    '@prisma/client/runtime/index-browser',
]

describe('the lib.ts of a service', () => {
    test.each(serviceLibs())('%s reaches nothing that runs only on the server', lib => {
        expect(firstOffenceOf(lib)).toBe('')
    })

    test('would be refused for reaching an operations.ts, so the imports are followed', () => {
        expect(firstOffenceOf('src/services/visibility/operations.ts')).toContain('src/lib/ow-server-only.ts')
    })
})

type Import = { from: string } | { unreadable: string }
type Step = { file: string } | { offence: string }

function serviceLibs() {
    return readdirSync(join(root, 'src/services'), { recursive: true, encoding: 'utf8' })
        .filter(path => basename(path) === 'lib.ts')
        .map(path => join('src/services', path))
        .sort()
}

/** The nearest thing a file reaches at run time that it may not, as the chain of files to it, one on each line. */
function firstOffenceOf(start: string): string {
    const chains = [[start]]
    const seen = new Set([start])
    for (const chain of chains) {
        for (const step of stepsFrom(chain[chain.length - 1])) {
            if ('offence' in step) return [...chain, step.offence].join('\n  -> ')
            if (!seen.has(step.file)) {
                seen.add(step.file)
                chains.push([...chain, step.file])
            }
        }
    }
    return ''
}

function stepsFrom(file: string): Step[] {
    if (/\bprocess\.env\b/.test(readFileSync(join(root, file), 'utf8'))) {
        return [{ offence: 'process.env, which is empty in a browser' }]
    }
    return runtimeImportsOf(file).flatMap(imported => {
        if ('unreadable' in imported) return [{ offence: `${imported.unreadable}, which names no file to follow` }]
        const step = follow(imported.from, file)
        return step ? [step] : []
    })
}

/** Where an import leads, or nothing for a package that runs in a browser. What it does not know is an offence. */
function follow(specifier: string, importer: string): Step | undefined {
    if (specifier.startsWith('node:') || builtinModules.includes(specifier)) {
        return { offence: `${specifier}, a module of Node` }
    }
    if (browserPackages.includes(specifier)) return undefined

    const { resolvedModule } = ts.resolveModuleName(specifier, join(root, importer), compilerOptions, ts.sys)
    if (!resolvedModule) return { offence: `${specifier}, which cannot be resolved` }

    const file = relative(root, resolvedModule.resolvedFileName)
    if (file.startsWith('..') || file.split('/').includes('node_modules')) {
        return { offence: `${specifier}, a package not in browserPackages of this test` }
    }
    if (file === 'src/lib/ow-server-only.ts') return { offence: `${file}, the mark of what runs only on the server` }
    if (file === 'generated/pn-prisma/client.ts') return { offence: `${file}, the Prisma client` }
    if (/\.d\.\w+$/.test(file)) return { offence: `${file}, which says nothing of what runs` }
    return { file }
}

/** What a file imports when it runs. An import of types alone is erased by the compiler. */
function runtimeImportsOf(file: string): Import[] {
    const source = ts.createSourceFile(file, readFileSync(join(root, file), 'utf8'), ts.ScriptTarget.Latest)
    const imports: Import[] = []
    visit(source)
    return imports

    function visit(node: ts.Node) {
        const specifier = runtimeSpecifierOf(node)
        if (specifier) {
            imports.push(ts.isStringLiteralLike(specifier)
                ? { from: specifier.text }
                : { unreadable: specifier.getText(source) })
        }
        ts.forEachChild(node, visit)
    }
}

function runtimeSpecifierOf(node: ts.Node): ts.Expression | undefined {
    if (ts.isImportDeclaration(node)) return isErasedImport(node.importClause) ? undefined : node.moduleSpecifier
    if (ts.isExportDeclaration(node)) return isErasedExport(node) ? undefined : node.moduleSpecifier
    if (ts.isExternalModuleReference(node)) return node.expression
    if (ts.isCallExpression(node) && isImportOrRequire(node.expression)) return node.arguments[0]
    return undefined
}

function isErasedImport(clause: ts.ImportClause | undefined) {
    if (!clause) return false
    return clause.isTypeOnly || (!clause.name && areAllTypes(clause.namedBindings))
}

function isErasedExport(node: ts.ExportDeclaration) {
    return node.isTypeOnly || areAllTypes(node.exportClause)
}

function areAllTypes(bindings: ts.NamedImportBindings | ts.NamedExportBindings | undefined) {
    if (!bindings || !(ts.isNamedImports(bindings) || ts.isNamedExports(bindings))) return false
    return bindings.elements.length > 0 && Array.from<ts.ImportOrExportSpecifier>(bindings.elements)
        .every(element => element.isTypeOnly)
}

function isImportOrRequire(called: ts.Expression) {
    return called.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(called) && called.text === 'require')
}

/** Those of tsconfig.json, for its aliases, without a search for the files it includes. */
function readCompilerOptions(): ts.CompilerOptions {
    const config = ts.getParsedCommandLineOfConfigFile(join(root, 'tsconfig.json'), {}, {
        ...ts.sys,
        readDirectory: () => [],
        onUnRecoverableConfigFileDiagnostic: ({ messageText }) => {
            throw new Error(ts.flattenDiagnosticMessageText(messageText, '\n'))
        },
    })
    if (!config) throw new Error('tsconfig.json cannot be read')
    return config.options
}

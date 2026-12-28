/** @jest-config-loader esbuild-register */

import nextJest from 'next/jest.js'
import type { Config } from 'jest'

const createJestConfig = nextJest({ dir: './' })

const config: Config = {
    coverageProvider: 'v8',
    globalSetup: './tests/globalSetup.ts',
    testEnvironment: './tests/PrismaTestEnvironment.ts',
    setupFiles: ['./tests/structuredClone.ts'],
    setupFilesAfterEnv: ['./tests/tableWatchCheck.ts', './tests/setup.ts', './tests/cleanup.ts'],
    collectCoverageFrom: ['src/**/*.{ts,tsx}'],
    coverageReporters: ['text-summary'],
    globals: {
        'ts-jest': {
            useESM: true,
        },
    }
}

export default async function jestConfig() {
    const base = await createJestConfig(config)()
    return {
        ...base,
        transform: {
            ...Object.fromEntries(Object.entries(base.transform ?? {}).map(withDefinedClassFields)),
            ...base.transform,
        },
        transformIgnorePatterns: [], // This needed to transform node_module from es6 syntax, to a syntax jest can handle
    }
}

type Transform = [string, string | [string, unknown]]

/** The transform for Prisma 8 alone, whose classes redefine a field that is read only on the class they extend. */
function withDefinedClassFields([, transform]: Transform): Transform {
    const [transformer, options] = typeof transform === 'string' ? [transform, {}] : transform
    return ['/node_modules/@prisma/orm-.+\\.m?js$', [transformer, {
        ...(typeof options === 'object' ? options : {}),
        jsConfig: { compilerOptions: { useDefineForClassFields: true } },
    }]]
}

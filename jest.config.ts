/** @jest-config-loader esbuild-register */

import nextJest from 'next/jest.js'
import type { Config } from 'jest'

const createJestConfig = nextJest({ dir: './' })

const config: Config = {
    coverageProvider: 'v8',
    globalSetup: './tests/globalSetup.ts',
    testEnvironment: './tests/PrismaTestEnvironment.ts',
    // A worker keeps part of what each test file loaded, and near its heap limit it stalls for seconds to collect it.
    workerIdleMemoryLimit: '1GB',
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
        transformIgnorePatterns: [], // This needed to transform node_module from es6 syntax, to a syntax jest can handle
    }
}

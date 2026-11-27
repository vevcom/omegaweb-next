import { jest } from '@jest/globals'

/**
 * There is no router outside a page Next serves, and the button of a section's error takes one. A
 * test imports this before what it tests, as it does `requestHeaders`.
 */
jest.mock('../../src/hooks/useSiteRouter', () => ({ __esModule: true, default: () => ({}) }))

import { siteDeclarations } from '@/lib/sites/siteDeclaration'
import type { ThemeColors } from '@/lib/theme'

export const careersTheme: ThemeColors = {
    'color-scheme': 'light',
    '--color-base-100': siteDeclarations.CAREERS.background,
    '--color-base-200': '#ffffff',
    '--color-base-300': '#e2e7ef',
    '--color-base-content': '#0f172a',
    '--color-primary': '#0891b2',
    '--color-primary-content': 'hsl(0, 0%, 10%)',
    '--color-secondary': '#1a2744',
    '--color-secondary-content': 'hsl(0, 0%, 100%)',
    '--color-accent': '#ffc23c',
    '--color-accent-content': 'hsl(0, 0%, 10%)',
    '--color-neutral': '#c2cbd9',
    '--color-neutral-content': 'hsl(0, 0%, 10%)',
    '--color-info': '#22d3ee',
    '--color-info-content': 'hsl(0, 0%, 10%)',
    '--color-success': 'hsl(120, 60%, 32%)',
    '--color-success-content': 'hsl(0, 0%, 100%)',
    '--color-warning': '#ffc23c',
    '--color-warning-content': 'hsl(0, 0%, 10%)',
    '--color-error': 'hsl(0, 70%, 45%)',
    '--color-error-content': 'hsl(0, 0%, 100%)',
}

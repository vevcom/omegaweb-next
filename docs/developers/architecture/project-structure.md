# Project structure

```
src/
├── app/                    # Next.js app directory: pages, routes, layouts
│   ├── layout.tsx          # The document and the shared providers, no navigation or theme
│   ├── _components/        # Shared React components
│   ├── _capabilities/      # Actions, capabilities and server capabilities of the services, in a tree that mirrors services/
│   ├── api/                # API routes, e.g. NextAuth
│   ├── (omegaweb)/         # Omega's site: its navigation and the user's theme
│   │   ├── admin/          # Admin pages
│   │   └── [feature]/      # Feature-specific pages
│   ├── (careers)/          # The career pages as their own site: own layout, theme and fonts
│   │   └── career/
│   └── (revue)/            # The revue pages as their own site, with RevueShell as their header and footer
│       └── revue/
│           ├── [year]/         # A revue's pages, painted with the theme revueThemeOf derives from its palette
│           └── (static-theme)/ # Every other page, painted with the static revueTheme
├── auth/                   # Authentication and authorization
│   ├── authorizer/         # Authorization classes
│   ├── session/            # Session management
│   └── nextAuth/           # NextAuth configuration
├── services/               # Business logic layer: ServiceOperations
│   ├── users/
│   ├── groups/
│   ├── cms/
│   └── [domain]/           # Domain-specific services
├── prisma/                 # Database
│   ├── schema/             # Prisma schema files, split by domain
│   ├── seeder/             # Database seeding
│   └── client.ts           # Prisma client instance
├── lib/                    # Utility libraries
│   ├── jwt/                # JWT token utilities
│   ├── dates/              # Date handling with Luxon
│   └── paging/             # Pagination utilities
├── contexts/               # React contexts
├── hooks/                  # React hooks
├── styles/                 # Global SCSS styles
└── typings/                # TypeScript type definitions

generated/
├── pn-prisma/              # Generated Prisma client
└── table-map/              # Generated table map, by which the local cache forgets
```

# A new feature from schema to page

This page builds a small feature from the database to the page, one file at a time, and links each step to the page that
states its rules. The example is the licenses of images, which an admin lists, makes, changes and deletes on `/admin/licenses`.
It is in the repository as shown here, in `src/services/licenses/`, `src/app/_capabilities/licenses/` and
`src/app/(omegaweb)/admin/licenses/`, so open the files beside this page. Imports and comments are left out where they are not
shown, and any other part left out is marked with `// ...`.

A request to change a license goes through the parts in this order:

```text
form → action → operation (schema, authorizer, then the body) → database
```

## 1. The schema

A model goes in the file of its domain under `src/prisma/schema/`. `License` is in `image.prisma`:

```prisma
model License {
  id   Int    @id @default(autoincrement())
  name String @unique
  link String

  images Image[]

  @@unique([name, link])
}
```

What must always hold is a constraint in the database, as `@unique` is here. See
[The Prisma schema](../database/schema.md) and [Concurrency](../conventions/concurrency.md).

## 2. The permission

What only some may do needs a permission. It is a value of the enum `Permission` in `src/prisma/schema/permission.prisma`, and
an entry of `permissionConfig` in `src/services/permissions/constants.ts`, which is what an admin reads when giving it:

```ts
LICENSE_ADMIN: {
    name: 'Lisensadministrator',
    description: `
        kan administrere lisenser. Alle som eier et bilde kan
        legge til en lisens uavhengig av denne tillatelsen
    `,
    category: 'diverse admin',
    canBeDefault: false,
},
```

`canBeDefault` says whether it may be given to everyone, visitors too.

## 3. The migration

When the schema is done, make the migration and commit it with the schema:

```bash
npm run docker:migrate:dev -- --name <name>
npx prisma generate
```

The first writes the SQL, which for this model holds `CREATE TABLE "License"`. The second makes the TypeScript types on your
machine. A pull request has one migration for a feature, so make it again if you change the schema. See
[Migrations](../database/migrations.md).

**To get the new permission in development, start the app again** with `npm run docker:dev`, and sign in as `harambe` with the
password `password`. The seed runs at every start, and `seedDevPermissions` gives Harambe's committee every permission there is,
also one added since the last start. It takes none away, and you need no `docker:reseed`, which would wipe your data. If you were
signed in already, the session has the permission within five minutes, or at once when you sign in again. In production no group
has it until an admin gives it on `/admin/permissions-of-groups`.

## 4. The schemas

`src/services/licenses/schemas.ts` says what is valid. `data` is what a user writes, and `params` is what points out the thing
acted on:

```ts
export const licenseDataFieldSchemas = z.object({
    name: z.string().trim().min(
        5, 'Navn må være minst 5 tegn langt'
    ).max(
        50, 'Navn kan maks være 50 tegn langt'
    ),
    link: z.string().trim().min(
        1, 'Lenken kan ikke være tom'
    ).refine(isSafeLink, safeLinkMessage),
})

export const licenseParamsFieldSchemas = z.object({
    id: z.number(),
    // ...
})
```

The messages are shown in the form, so they are in Norwegian. The common faults, such as a text that is too long, have a message already, so write one only where it says more. See [Naming](../architecture/services/naming.md).

## 5. The contract

`src/services/licenses/contract.ts` lists the operations: what each takes, and who may call it.

```ts
const license = licenseDataFieldSchemas.pick({
    name: true,
    link: true,
})

const licenseId = licenseParamsFieldSchemas.pick({
    id: true,
})

// ...

export const licenseContract = defineContract('licenses', {
    create: {
        data: license,
        authorizer: Require.permission('LICENSE_ADMIN'),
    },
    readAll: {
        authorizer: Require.nothing(),
    },
    update: {
        params: licenseId,
        data: license.partial(),
        authorizer: Require.permission('LICENSE_ADMIN'),
    },
    destroy: {
        params: licenseId,
        authorizer: Require.permission('LICENSE_ADMIN'),
    },
})

// ...
```

`readAll` lets everyone in, since a license is shown with every image that has it. See
[The contract](../architecture/services/contracts.md) and [Authorizers](../architecture/authorizers.md).

## 6. The operations

`src/services/licenses/operations.ts` does the work. It imports `'@ow-server-only'` first, so that it never reaches the browser:

```ts
import '@ow-server-only'
// ...

export const licenseOperations = {
    create: defineOperation(licenseContract.create, {
        read: false,
        operation: async ({ prisma, data }) => await prisma.license.create({
            data,
        }),
    }),
    readAll: defineOperation(licenseContract.readAll, {
        read: true,
        operation: async ({ prisma }) => await prisma.license.findMany()
    }),
    // ...
    update: defineOperation(licenseContract.update, {
        read: false,
        operation: async ({ prisma, params, data }) => {
            await prisma.license.update({
                where: {
                    id: params.id
                },
                data
            })
        }
    }),
    // ...
} as const

// ...
```

`read` says whether the operation only reads, see
[A nested call says who it is made for](../architecture/services/index.md#a-nested-call-says-who-it-is-made-for).

When the body runs, the input is valid and the caller is allowed, so it checks neither. It uses the `prisma` it is given and not
one it imports, so that it runs in the caller's transaction.

What the rules of the feature refuse is thrown as a `ServiceError`, with a message for the user. `destroy` refuses to delete a
license that images have:

```ts
destroy: defineOperation(licenseContract.destroy, {
    read: false,
    operation: async ({ prisma, params }) => {
        // ...
        if (imagesOfLicense.length > 0) {
            throw new ServiceError(
                'UNPERMITTED CASCADE',
                'Lisensen har bilder tilknyttet - slett bildene først eller endre lisensen på bildene'
            )
        }

        await prisma.license.delete({ where: { id: params.id } })
    }
}),
```

See [Services](../architecture/services/index.md) and [Error handling](../conventions/error-handling.md).

## 7. The actions

A form runs in the browser, which reaches an operation through a server action. `src/app/_capabilities/licenses/actions.ts` makes
one of each operation a client component calls:

```ts
'use server'

import { makeAction } from '@/lib/capabilities/makeAction'
import { licenseOperations } from '@/services/licenses/operations'

export const createLicenseAction = makeAction(licenseOperations.create)
// ...
export const updateLicenseAction = makeAction(licenseOperations.update)
```

`readAllLicensesAction` is there because a field in the browser lists the licenses. A read that only a page needs has no action.
See [The files of a service](../architecture/services/folder-structure.md).

## 8. The capabilities

`src/app/_capabilities/licenses/capabilities.ts` joins the contract with the actions. It is what the frontend imports:

```ts
export const licenseCapabilities = defineCapabilities(licenseContract, {
    create: createLicenseAction,
    readAll: readAllLicensesAction,
    update: updateLicenseAction,
    destroy: destroyLicenseAction,
})
```

A capability holds an action with its schemas and its authorizer, so a form made of it checks the input, and is hidden from one
who may not send it, by the same rules as the operation. See [Capabilities](../architecture/capabilities.md).

A server component calls the operations through `serverCapabilities.ts` beside it, which joins the capabilities with the
operations:

```ts
import '@ow-server-only'
// ...

export const licenseServerCapabilities = ServerCapabilities.from(licenseCapabilities, licenseOperations)
```

See [Server capabilities](../frontend/calling-services.md#server-capabilities).

A `clientCapabilities.ts` beside them is needed only when `useAction`, `useAllowed` or a paging takes one of the capabilities, or
they are handed to a sub-service's component, see
[When a service has capabilities](../architecture/services/folder-structure.md#when-a-service-has-capabilities). The licenses have
one, since the field that picks a license reads them with `useAction`.

## 9. The forms

The forms are declared in a client file beside the page, `src/app/(omegaweb)/admin/licenses/LicenseSubmitters.tsx`:

```tsx
'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { licenseCapabilities } from '@/capabilities/licenses/capabilities'

export const CreateLicenseSubmitter = Submitter.fromCapability({
    capability: licenseCapabilities.create,
}, ({ Field }) => <>
    <Field kind="string" name="name" label="Navn" />
    <Field kind="string" name="link" label="Lenke" />
</>)

// ...

export const DestroyLicenseSubmitter = Submitter.fromCapability({
    capability: licenseCapabilities.destroy,
})
```

The compiler holds each `name` to the schema. A form with no fields is a button. See [Forms](../frontend/forms/index.md).

## 10. The way to the page

A page is declared in the `routes.ts` of the top-level folder it stands in, which for the admin pages is
`src/app/(omegaweb)/admin/routes.ts`. It is one line, with the name links have for the page and the name of its folder:

```ts
export const adminRoutes = routes({ site: 'OMEGAWEB', mount: '/admin' }, {
    // ...
    licenses: page('licenses'),
    // ...
})
```

A page in a new top-level folder gets a `routes.ts` of its own there. See [Routes and links](../frontend/routes.md).

An admin page is also an item of `adminNavDef` in `src/app/(omegaweb)/admin/adminNavDef.ts`. It comes before the page, since the
page names the item by its `key`, and does not compile until the item is there. The item goes in the `items` of the group it is shown
under in the menu:

```ts
export const adminNavDef = defineGroupedNavDef([
    // ...
    {
        header: { icon: faListDots, title: 'Annet' },
        items: [
            // ...
            {
                key: 'licenses',
                name: 'Lisenser',
                href: adminRoutes.licenses.href,
                needsCapabilities: () => [
                    { capability: licenseCapabilities.create },
                    { capability: licenseCapabilities.update },
                ],
            },
            // ...
        ],
    },
])
```

The item is shown to those who pass one of its capabilities, and `authorizeAdminPage` in the page below asks the same, so the menu
and the page always agree.

## 11. The page

`src/app/(omegaweb)/admin/licenses/page.tsx` is a server component, so it calls the operation through the server capabilities and
not through an action. ESLint refuses importing `operations.ts` in a page. The folder is the address, and the page takes the
route declared for it:

```tsx
const { page, generateMetadata } = serverPage({
    route: adminRoutes.licenses,
    operation: async ({ session }) => {
        await authorizeAdminPage('licenses', session)
        return licenseServerCapabilities.readAll({})
    },
    metadata: () => ({ title: 'Lisenser' }),
    render: ({ data: licenses }) => (
        <div className="p-[1em]">
            {/* ... the heading, and the table of licenses with the forms of each row ... */}
            <Form.Form submitter={CreateLicenseSubmitter} title="Lag ny lisens" submitText="Lag" refreshOnSuccess />
        </div>
    ),
})

export default page
export { generateMetadata }
```

Each row of the table has a pop-up with its forms. They are told which license they are about with `Submitter.bind`:

```tsx
<SettingsHeaderItemPopUp popUpKey={`LicenseSettings ${license.id}`}>
    <Form.Form
        submitter={Submitter.bind(UpdateLicenseSubmitter, { params: { id: license.id } })}
        defaultValues={{ name: license.name, link: license.link }}
        title="Endre lisens"
        submitText="Endre"
    />
    {/* ... the form that deletes it ... */}
</SettingsHeaderItemPopUp>
```

See [Calling services](../frontend/calling-services.md), [Pop-ups](../frontend/pop-ups.md) and
[Styling](../frontend/styling.md).

## 12. Before the pull request

1. Test the rules of the feature in `tests/services/`, see [Testing](../testing/index.md). The licenses have no test file of their
   own. `tests/services/flairs.test.ts` is a short one to start from.
2. Give the feature data in development, if it is empty without it, see [Seeding](../database/seeding.md#adding-seed-data).
3. Run `npm run lint`, `npx tsc --noEmit` and `npm run docker:test`.
4. Write in the docs what others must know to use or change it, see [Writing docs](../writing-docs.md).
5. Open the pull request, see [Git and pull requests](../conventions/git-and-pull-requests.md).

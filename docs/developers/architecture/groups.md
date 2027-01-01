# Groups

A group is a `Group` and one row of its `groupType`, whose service in `src/services/groups/` builds its operations from the group type factories. Every type implements `groupTypeContract`, the reads, on the key `groupType` of its contract, and its migration on the key `migration`: `groupMigrationContract` for a type migrated one group at a time, by hand, and `groupStraightAwayMigrationContract` for one that follows Omega's order. These contracts, and the two below on members, are in `groups/subservice/contract.ts`, with the entries of each.

## The forms of a migration

`MigrateGroup` and `PensionGroup` in `_components/Group/` show the forms of `groupMigrationContract`, declared in `GroupMigrationSubmitters.tsx`, each given a type's client capability of its entry as `capability`: the page steps down to the type's migration and binds it, `ClientCapabilities.bind(ClientCapabilities.under(committeeClientCapabilities, 'migration'), { authorizerData })`, and gives each form its part, as `ClientCapabilities.under(migration, 'pension')`. Each of the two stands in its own `Form.Allowed`, and is given as `frame` the heading a page shows it under and the element around both with its class, so a page gates neither.

## Members in a chosen order

A type whose members are listed in an order someone chose, a committee or a revue sub group, implements `groupMembersOrderContract.reorderMembers` on the key `reorderMembers` of its contract, which takes every member of the order, the hidden ones too. `ManageGroupMembers` drags them as an `order` field of the form of its `ReorderGroupMembersSubmitter`, given the type's client capability of the entry bound as `reorder`, as the committee's page binds `ClientCapabilities.under(committeeClientCapabilities, 'reorderMembers')`, and lists them as plain rows, its `fallback`, to one its authorizer refuses, and its own order shows only the active members of a type that hides the inactive ones, which keep their places.

## Members added by hand

A type whose members are added and removed by hand, a committee, an interest group, a manual group, a study programme or a revue sub group, implements `groupMemberManagementContract` on the key `members` of its contract. A member added through a form starts as no admin, since the forms leave `admin` out. A caller who may add members may still send it, and the revue's seeder does.

**Removing a member keeps the membership**, inactive, as the group's history. `destroyMembership` deletes it for good, so it is only for one that should never have been there.

`ManageGroupMembers` in `_components/Group/` is given a type's client capabilities of it as `capabilities`, `ClientCapabilities.under(committeeClientCapabilities, 'members')`, bound on the page with the authorizer data of each entry, which `groupMembersAuthorizerData` beside it gives from the group's, and is shown, in the `frame` a page may give it, to those who may add or remove members.

`ManageGroupMemberships` is given the same for a type whose titles and admins are not set by hand, a study programme, and calls `addMembers`, `removeMembers` and `destroyMembership` alone. Its forms are declared in `GroupMemberManagementSubmitters.tsx`, and the add form is a `users` field.

Each column of its rows stands with its form and is decided by it alone: the title is the form of `setMemberTitle`, with the title as text as its `fallback`, and the column of the admin, the column that takes a member out and the drag handle's stand in `Form.Allowed` of their submitters, the one that takes out in `anyOf` of `removeMembers` and `destroyMembership`, so a page hands it no verdict. Each row is a grid of its own, and the list gives them their tracks, and the width they stack at, in CSS from which of those columns' headings are there (`has-[...]`). The buttons that open the add forms are shown by `Form.Allowed` of the add submitter.

A page that lays out more with the members and shows it by one of those authorizers gates it with the same capabilities, as the revue group page shows its section in edit mode by `Form.Editable` of the add submitter, `Submitter.setCapability(AddGroupMembersSubmitter, ClientCapabilities.under(capabilities, 'addMembers'))` (`ManageMembersInEditMode.tsx`).

## The Omega membership level

A user holds one active membership of the Omega membership groups, and the level it gives and the user's admission trials follow each other: the last trial gives sysken, and a lower level deletes the trials. **Whatever writes either holds the user's level first**, with `omegaMembershipGroupOperations.internal.lockUserLevel`, in the transaction that writes and before it reads what it decides from. That is a lock on the row of the user. After it come the trials and the memberships, and the login sessions last, so two that write for one user wait for each other and never both for the other. `writeUserLevel` takes it itself, and outside a transaction it throws.

`readUserLevel` takes no lock and writes nothing for a user with one active membership. For one with none or several, it repairs.

## Reading across the types

**The groups' own** are what reads or writes across every type and belongs to no type, beside the group types' sub-service in `groups/subservice/`. `groupContract` in `groups/contract.ts` holds two entries, neither with an action, since only the server reads the groups: a server component calls them through `groupServerCapabilities`. `readGroupsOfUser` reads the groups one user is or has been a member of, for that user alone. `readExpandedOfAllTypes`, whose operation is in `groups/readExpandedOfAllTypes.ts`, is a forward that gives the groups of each type whose own `readExpanded` lets the one who asks in, and `null` for each other type, in one read and in the order they were made. A page or a section asks for them with `groupServerCapabilities.readExpandedOfAllTypes({})`, as `WithGroups` and `MailServerNodePage` do, see [Sections of a page](../frontend/sections.md). The cross-type sub-operations of `groupOperations` in `groups/operations.ts`, which only server code calls, are entries of `groupInternalContract` and have no authorizer.

## Adding a group type

The compiler does not find every place that lists the types: a new type is also added to `checkGroupValidity` in `groups/assertGroupValidity.ts`, `groupLib.inferNameIfValid` in `groups/lib.ts`, the generics of `groups/types.ts`, `groupsWithRelationsIncluder` and `readGroupsOfUserIncluder`, the lockers' reservation includer and the mail traversal's `groupTypeRelations`.

## Who may read the members

**Reading the members of a group gives out the users behind the memberships**, so the `readMembers` of every type takes `USERS_USE` beside the type's own read permission, `requireReadGroupMembers` in `groups/auth.ts`. The type's own is not enough: it may be a default permission, which a visitor who is not signed in holds too, as `CLASS_USE` and `MANUAL_GROUP_USE` are in development, and any other may be made one later.

A type whose members are managed on the site, a committee, an interest group, a manual group, a study programme or a revue sub group, takes `requireReadManagedGroupMembers`, which lets in the group's own admin besides. They manage the members without the type's admin permission, and the pages that offer it read the members first. Classes and omega membership groups, whose members are decided elsewhere, do not take it.

A user may always read their own memberships. Reading another's takes the type's read permission and `USERS_USE`, `requireReadMembershipsOfUser`. Those in a revue sub group take `USERS_USE` alone.

## Pensioned groups

**A pensioned group** is history, and every operation that would change one refuses it by its authorizer: the authorizer ANDs `groupNotPensioned` from `groups/auth.ts` after its own, `Require.allOf(authorizer, groupNotPensioned)`, so one who may not act on the group is told that first, and takes `{ pensioned }`, which the server reads with `isGroupPensioned` in `groupChecks.ts` and a page gives from the group it shows, as `authorizerData: { groupId, pensioned: group.pensioned }`, deciding nothing of it itself.

The group type factories give the authorizers of a type's `members`, `reorderMembers` and `migrateGroup` the group's id and whether it is pensioned. `pension`, which brings a group back, and the reads take a pensioned group. A revue group is pensioned when its sub group is, since a committee's pension is its own.

## Revue groups

A revue sub group (`groups/revueSubGroups/`) has no name of its own: it is named by its revue group, which the revue service (`revue/groups/`) makes and destroys it with through `internal`. A revue group is a committee or a revue sub group, and `RevueGroupInRevue` says which revues it is in and which order of its group's memberships is each revue's.

Those memberships are the revue's members: only the active ones while the group stands in that order, and every one once it has moved past it or been pensioned. Removing a member deactivates the membership, so one removed during the year is listed again once the group is migrated, and an admin takes a membership out of a revue for good with the group's `destroyMembership`.

A revue may be made with groups, each at an order chosen for it, which it puts in through `addToRevue` in its own transaction and changes nothing else about. Migrating and pensioning a sub group is done on its own admin page.

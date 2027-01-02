# Visibility

**A visibility** is a list of requirements, all of which must pass, and a requirement a list of conditions, one of which must. A condition is a group with what of its memberships count: `order`, the memberships of that order or of any order when null, `onlyActive`, only the active ones, and `onlyAdmins`, only the group's admins.

`checkVisibility` says whether memberships pass one, and `passesVisibilityWhere` and `visibilityFilter` in `src/auth/visibility/` say the same as filters on users and on visibilities, so the three must change together.

The admin level of a double level visibility is refused by its entry's data schema when it has no requirements, which lets everyone in, or a requirement with no group, which lets no one in but the site-wide permission, so the editor shows why at its field. An event's administrators are no double level and may be a requirement with no group, which leaves the event to `EVENT_ADMIN` and its creator's draft (`hasNoAdministrators` in `events/auth.ts`).

## On the frontend

**A visibility on the frontend** has factories of its own, in `src/app/_components/Visibility/`. An owner calls `implementVisibilityUI` or `implementDoubleLevelVisibilityUI` from `VisibilityComponents.tsx` once, in a `'use client'` file beside its pages such as `news/newsVisibility.ts`, with its client capabilities and its wording (`verb`, and `everyone` for what no requirements means) and `defaultMembershipRequirements`, what a group picked in the editor starts as by its group type: `{ order, onlyActive }`, where `order` is a number, null for any order or `'CURRENT_GROUP_ORDER'`, the picked group's own current order, which need not be Omega's.

A picked group never starts as only the admins. It has no default, so every owner states it, for each level of a double level, with one of the two records in `defaultMembershipRequirements.ts` beside the factory. A visibility of who sees or signs up takes `regularDefaultMembershipRequirements`, which for most groups means the members of the group's current order, also those no longer active. One of who administers or changes something takes `adminDefaultMembershipRequirements`, which means those who are active now, whichever order they joined in, so the right ends with the membership. So do the recipients of a notification sent by hand, since it is sent at once, and those with access to a notification channel, which outlives the orders of a group. The file says which groups are exceptions to the first, and why.

## What a factory gives

It gets `kind`, the editor as a kind of a declared form with its wording bound and its `heading` carried as its label, `Field`, the editor alone, for a kind of a form's own, `Description`, `describe` and `heading`, and, given `capabilities`, `Form`, which saves the visibility on its own, and for a double level `kinds`, every kind and each level's `kind` as `adminVisibility` and `regularVisibility`, which the form that creates the owner binds whole, and `Forms`, `Allowed` and `Description` for both.

`capabilities` is a function of the owner's implementation params and the matrix, which binds the client capabilities of the owner's whole implementation, `ClientCapabilities.under(mailingListClientCapabilities, 'visibility')`, with the params and the matrix as each entry's authorizer data, `{ readMatrix: { visibility }, update: { visibility } }`, and for a double level `{ readDoubleLevelMatrix: { visibility }, updateRegularLevel: { visibility }, updateAdminLevel: { visibility } }`. A double level always takes it, and a single one leaves it out where the visibility is saved with something else, as the event's, or by an operation of the owner's own, as a notification channel's, and then has no `Form`. So an owner says once what its forms act with, and a mount gives `implementationParams`, such as `{ id: news.id }`, and the matrix, each once.

`Form` mounts the form of `update`, declared in `VisibilityForm.tsx`, and shows what it is given as children above the editor. The aliases and the mailing lists have a factory each, since their capabilities differ. See `mailServer/components/mailOwnersVisibility.ts` and `EditMailingList.tsx`.

`Forms` of a double level mounts each level's form, declared in `DoubleLevelVisibilityForms.tsx` and shown to those its authorizer lets in, and `Allowed`, given the same params and matrix, is `Form.Allowed` with `anyOf` the two, shown to those who may change either level, such as the button of the pop-up `Forms` stands in. See `news/newsVisibility.ts` and `news/[nameAndId]/NewsVisibilityAdmin.tsx`, and for `Allowed` `image-collections/dynamic/[name]/CollectionAdmin.tsx`.

## The wording

The form that creates the owner, the one that changes it and the text describing it import that one object of wording, so they cannot say different things. Nothing outside `Visibility/` renders `VisibilityMatrixEditor`. Who a visibility lets in is put into words by `describeVisibility` beside it, and by nothing else. It says of each group which of its memberships are meant, as the editor's chip does. `visibilityWarnings` beside it is what the editor warns of a visibility that lets no one in but may still be saved. A server component cannot reach into the object, so it renders a client component that does.

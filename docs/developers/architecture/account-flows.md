# Account flows

Choosing a password by mail and changing an email with verification are the same steps for a user and a company user. Their schemas are the sub-contract `accountFlowsContract` in `src/services/accountFlows/contract.ts`, which each kind implements whole on the key `accountFlows` of its own contract, with `Require.nothing()` for each, and their steps are written once in `src/services/accountFlows/implement.ts` as `implementAccountFlows(flows, kind)`, where a kind says where the account is stored, what its token audiences are, what its mails say, which account a login session is of and what its session token is. `userAccountFlows` in `src/services/auth/accountFlows.ts` is the user's and `companyUserAccountFlows` in `src/services/careers/companies/users/auth/accountFlows.ts` the company user's.

Each kind has its own token audiences, so a token for one can never act on the other. A company user gets their first password from the same link that replaces a forgotten one, sent from their page under the company. On the frontend `implementAccountFlowComponents` mirrors it, called once for each kind (see [On the frontend](#on-the-frontend)), and nothing under `(company-auth)` imports from `@/pageKits/auth`.

A company user is signed in as soon as they have chosen a password, where a user is sent to the login.

## On the frontend

The account flows on the frontend are the forms of `accountFlowsContract` and one factory, in `src/app/_components/AccountFlows/AccountFlowComponents.tsx`, the counterpart of `implementAccountFlows`. The forms are `SendResetPasswordEmailSubmitter`, `ResetPasswordSubmitter` and `VerifyEmailSubmitter`, and `implementAccountFlowComponents` takes a kind's client capabilities of its implementation, `capabilities: ClientCapabilities.under(authClientCapabilities, 'accountFlows')`, and gives each form its capability once, as it runs, beside what differs between the kinds: the site of the mail, the title and button of the password form, what follows a chosen password and what a verified email shows, which is given the verified account as the sub-contract's entry says it, the same for every kind.

It gets `SendResetPasswordEmailForm`, `ResetPasswordForm` and `VerifyEmail`, each taking its own props, such as the token, and what the kind's pages give every one of them, its `Mount`: the page kit's `pages` for a user, which is the mount and the config, and nothing for a company user.

The user's binding is `userAccountFlowComponents.ts` in the auth page kit's components, and the company user's is `companyUserAccountFlowComponents.ts` in `(careers)/career/(company-auth)/`. Each calls the factory at its top and exports its three components as they are, so a server page renders them straight.

The two kinds' implementations are of the very same entries and authorizers and are told apart by their contracts' names, so one kind's action in the other's capabilities is refused. The factory takes every kind's client capabilities, so it does not tell which kind it is given; the token audiences refuse a token of the other kind on the server.

# Path aliases

A file in the same folder, or in one below it, is imported with `./`, and everything else by an alias, such as
`@/services/omegaquotes/operations`. ESLint refuses going up a folder with `../`.

A service always imports its own contract as `./contract`. ESLint refuses it by its alias there, since a contract is its
service's own, and other code goes through its [capabilities](capabilities.md).

The aliases are `paths` in `tsconfig.json`, most named for the folder they lead to. `@/cms/*` and `@/careers/*` lead to two
folders each, the components or pages and the services, and the first that has the file is taken.

`#pickText` is no such alias but one of the `imports` in `package.json`, since it leads to one file in a server component and
to another elsewhere. See [Languages](../conventions/languages.md#in-a-component).

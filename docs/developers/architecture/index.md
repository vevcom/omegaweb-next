# Architecture

How the code is laid out, and how each part of it works.

- [Project structure](project-structure.md) and [Path aliases](path-aliases.md)
- [Services](services/index.md): the operations all business logic is written as
- [Authorizers](authorizers.md): who may do what, written once
- [Capabilities](capabilities.md): what the user may do on a page
- [Visibility](visibility.md): who something is shown to
- [Groups](groups.md): the group types, their members and their migration
- [Events](events/index.md): their kinds, slots, links to each other, deregistration and dots
- [Authentication](authentication.md): login sessions, and the one domain that signs users in
- [Company users](company-users.md): accounts for those who act for a company
- [Account flows](account-flows.md): choosing a password and changing an email
- [Background workers](workers.md): work that runs outside requests
- [Mail addresses](mail-addresses.md) and the [Mail server sync](mail-server-sync.md)
- [The store](store.md): the files users upload
- [Images](images.md): showing, uploading and collecting images
- [Notifications](notifications.md): their channels, who has access to them, and a user's feed
- [Chat](chat.md)
- [CMS](cms.md): content edited on the site
- [Social icons](social-icons.md): links to other platforms, and what addresses they take
- [The API](api.md): the routes other programs call, and their keys
- [The docs service](docs.md): how `/docs` shows these pages

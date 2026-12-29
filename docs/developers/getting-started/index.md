# Getting started

What you need before the first start. The pages after it:

- [Development](development.md): starting the app, its addresses, the containers and the packages.
- [Commands](commands.md): every command, and the page that says more about it.
- [Mail in development](mail.md): running the real mail server beside the app.
- [Chat in development](chat.md): running the chat beside the app.
- [Stripe in development](stripe.md): paying by card with test keys.
- [Building a site's app](native-app.md): the native projects, in Xcode and Android Studio.
- [A new feature from schema to page](new-feature.md): a small feature built one file at a time.

## What to install

- [Git](https://git-scm.com/downloads), connected to GitHub with an ssh key.
- [Docker](https://www.docker.com/products/docker-desktop/), which the app and its database run in.
- [Node.js](https://nodejs.org/), in the version `NODE_VERSION` names at the top of the `Dockerfile`, which the workflows use too.
  The [development container](#development-container) has a version of its own, from `.devcontainer/Dockerfile`.

Then clone the repository:

```bash
git clone git@github.com:vevcom/omegaweb-next.git
```

## Setting up the clone

1. Copy `.env.default` to `.env`, which holds the values of your own environment.
2. Copy `sites.example.json` to `sites.json`, see [Development](development.md).
3. Copy `next-env.default.d.ts` to `next-env.d.ts`.
4. Install the packages with `npm ci`.
5. Generate the Prisma client with `npx prisma generate`.

The first two are what the containers need. The others are for the editor, the linting and the type
checking on your machine. Then start the app, see [Development](development.md).

## Development container

A development container is a VS Code feature that lets everyone develop in the same environment. Ours is
in `.devcontainer/`.

1. Install [VS Code](https://code.visualstudio.com/download) and its
   [Dev Containers](https://marketplace.visualstudio.com/items?itemName=ms-vscode-remote.remote-containers)
   extension.
2. Start Docker.
3. Open the clone in VS Code, and run the command `Dev Containers: Reopen in Container` from the command
   palette.

The first start builds the container, which takes a while.

If you want to have access to the container outside vscode, use the command below.
```bash
docker exec -it -w /workspaces/omegaweb-next pn-dev /bin/bash
```

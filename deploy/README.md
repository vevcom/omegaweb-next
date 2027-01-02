# Deploying to Kubernetes

This directory holds the manifests for running the app on Kubernetes: the generic shape of
one installation, with nothing about where it runs. Domains, certificates, buckets, backups
and the release that runs are an installation's business and live with whoever runs one. Ours
is [vivat](https://github.com/vevcom/vivat). The compose files stay for development and tests.

```
deploy/
├── base/              # The app, the worker, the migrate job, the database and Redis
│   └── postgres.env   # The Postgres version, read here and by the compose files
├── overlays/
│   └── local/         # k3d on a workstation: locally built images, no TLS, store on the volume or S3
└── k3d/               # Local cluster config and up.sh
```

## What base expects

An overlay includes `base` and fills in what it leaves open:

- **Images.** The manifests name the images `omegaweb-next` and `omegaweb-next-tools`. The
  overlay sets the registry and the tag with `images:`. A release pushes the two, see
  `.github/workflows/release.yml`, and the packages are private because the build bakes in
  `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`, so the overlay also adds a pull secret.
- **The ingress host.** `ingress.yaml` routes `placeholder.invalid`. The overlay patches in its
  hosts and TLS.
- **The environment.** Every pod reads the `omegaweb-next-env` secret, with the variables of
  `.env.default`, and the `omegaweb-next-config` ConfigMap generated here, whose keys win. The app
  and the worker first read the `omegaweb-next-defaults` ConfigMap, whose keys the secret's win
  over. How the secret gets there is up to the overlay. The local one builds it from `.env`. The
  secret leaves out the `REDIS_URL` of `.env.default`, which is the dev and test stacks' and would
  win over base's with a host that is not there, and its `APP_INTERNAL_URL`, which is empty and would
  win too.
- **The sites.** Every pod mounts the `omegaweb-next-sites` ConfigMap as `sites.json`, which
  maps hosts to sites, and none start without it. The overlay generates it from its own file. A
  changed file rolls the pods. The ingress has to list the same hosts, aliases included, since
  the app sends aliases on itself, and the auth host when the file sets one apart with
  `"auth": true`, which is where everyone signs in and the one host Feide calls back to.
- **The database.** `database.yaml` is a CloudNativePG Cluster, so the operator has to be
  installed. It creates the `omegaweb-next-db-app` secret, whose `uri` key the pods read as
  `DB_URI`. Storage size and backups are patched in by the overlay.
- **Redis.** `redis.yaml` is the shared cache, which the app and the worker reach as `REDIS_URL`
  through the `omegaweb-next-defaults` ConfigMap. That one is read before the secret, so a
  `REDIS_URL` in the secret wins: an installation with a Redis of its own puts its url there,
  password and all, the password percent-encoded, since a url that cannot be read leaves the site
  running without the shared cache, with one error line as the only sign. Redis keeps nothing on
  disk and runs with `volatile-lru`, which the cache needs, also in a Redis of the installation's
  own: an answer expires and may be dropped, the count of writes it is judged by never is, since an
  answer that outlives the count can be given after a write to what it read. The overlay sets its
  size, `--maxmemory` in the container's args and the memory limit above it. A change of either, or
  of the image, ends the pod before the new one starts, so there are not two counts of writes
  meanwhile, and the app reads from the database until the new one is up. An overlay's patch on
  every Deployment meets Redis too, which has no `volumes` for one to add to. Whoever can write to
  Redis can give every visitor every permission, since the default permissions are one of the
  answers kept there, and decides the content of the special paragraphs, links and images. Base's
  has no password, so its NetworkPolicy lets only the app and the worker reach it. That holds only
  where the cluster's network enforces policies. Where it does not, run Redis with a password and
  put it in the url in the secret. Two installations on one Redis give each other's answers, so each
  has a Redis of its own, or a database index of its own in the url. With `REDIS_URL` empty in the
  secret, each pod keeps a cache in its memory, where a write in another pod or the worker is seen
  only after a minute. The older value can also be saved back over the newer one meanwhile, by a
  form that is filled from the older answer: the editor of a special paragraph, which saves by
  itself, the page of the default permissions, which saves the whole set, and the pop-ups of a
  special link and image. The same holds while one pod is cut off from Redis and another still
  answers from it. So an installation of more than one pod of the app keeps `REDIS_URL` set.
- **The mail server, the chat and the store.** `EMAIL_SERVER` is needed: production has no
  other server to send its mail through. The rest is optional. The sync of the mail
  server, the webmail, the chat and the bucket are each used when their variables are set, and left
  alone when they are not. `.env.default` says what the variables are and what happens without them.
  An overlay sets these groups, and gives its secrets the way it gives the others:
  - `EMAIL_`: the server the app sends through, the admin API the sync keeps in step, and the
    webmail. The admin password is a secret.
  - `CHAT_`: the chat's sign in, MAS, without whose `CHAT_AUTH_URL` the app's provider knows no
    chat, the chat's client, and the homeserver the sync keeps in step. `CHAT_HOMESERVER_URL` and
    `CHAT_MAS_URL`, MAS's admin API, are addresses the worker reaches inside the cluster.
    `CHAT_AS_TOKEN`, `CHAT_MAS_CLIENT_SECRET` and `CHAT_HS_TOKEN` are secrets.
  - `STORE_S3_`: the bucket, whose keys are secrets. See [The store](#the-store).
- **The app, for the worker.** `APP_INTERNAL_URL` is the Service of `app.yaml`, given through the
  `omegaweb-next-defaults` ConfigMap. The worker asks the app there which version it serves, and
  announces a release only once it serves it. An overlay that renames the Service or changes its port
  gives the new address in the secret, which wins, as for `REDIS_URL`. A network policy has to let the
  worker reach the app. Until the worker is answered no release is announced, and its log says what it
  got instead. With the variable empty none is either, which the log says once as the worker starts.
  The worker does not start with a value that is no http address.
- **What must agree with the other services.** The mail server and the chat have settings for the
  app too, documented in mail-infrastructure and chat-infrastructure:
  - The webmail and the chat's sign in are clients of the app's provider. The client id of each is
    the host of its address here, `EMAIL_WEBMAIL_URL` and `CHAT_AUTH_URL`.
  - The chat has the same three secrets, and its server name is `CHAT_SERVER_NAME`.
  - The homeserver is told where the app is, as the app's address inside the cluster followed by
    `/api/chat/appservice`. The app answers there for any host, as it does the healthcheck.

A sync applies in waves: the database and the environment first, then the migrate job, which
runs `migrate:deploy-and-seed`, then the app and the worker. A failed migration stops the sync,
so the old pods keep serving.

## The store

Without a bucket every file is on the volume. With one, the code says per kind of file where it
should be: originals and pdfs in the bucket, and the resized image variants on the volume, since
they can be made again and the bucket has a limit on objects. A file the wanted place refuses is
written to the other. The database remembers where each file is, and the store's workers move the
files that are in the wrong place. So setting a bucket, or changing where a kind of file should
be, needs no copying by hand.

The volume is the claim in `base/store-pvc.yaml`, which says why every pod has to run on one node.
**It is not backed up.** Deleting an object from a versioned bucket keeps its old versions, so
expire the noncurrent versions if the bucket's count of objects does not drop.

**Taking the bucket away** does need a step first. Once `STORE_S3_BUCKET` is unset, a file the
database places in the bucket can be neither read nor moved, and is a 404 until the bucket is set
again. So empty it first: release with `preferredLocation: 'VOLUME'` for the purposes kept in the
bucket, with the bucket still set, wait for the workers to move the files, and unset it once
`SELECT count(*) FROM "StoreFile" WHERE location = 'S3'` is 0.

**Losing the volume** costs what was only there:

- The image variants come back on their own. The store's worker finds the variants whose content
  is gone, and the image worker makes them again from the originals, one image at a time. Until
  it has caught up an image shows its blur placeholder. A volume that is not mounted looks the
  same as a lost one, and sets off the same work.
- Originals and pdfs are on the volume only when the bucket refused them, until the worker has
  moved them there. That is the state right after the first release with this store, while the
  bucket is at its limit. One that is lost is gone: the worker logs it as an error on every run,
  with the image or the ombul it belonged to, until it is uploaded again.

## Trying it locally

You need Docker and the tools in the repo's flake, which `nix develop` puts on your path.

```bash
./deploy/k3d/up.sh                 # cluster, CNPG, images, secrets, overlay
open http://omegaweb-next.localhost:8080
k3d cluster delete omegaweb-next     # tear down
```

`up.sh` applies the local overlay with `kubectl` and does not use Argo CD. To try Argo CD
itself, push your branch, set it as `targetRevision` in vivat's
`clusters/local/omegaweb.yaml` and start from a fresh cluster:

```bash
k3d cluster delete omegaweb-next
./deploy/k3d/up.sh --argocd          # Argo CD deploys the pushed branch
kubectl -n argocd get secret argocd-initial-admin-secret -o jsonpath='{.data.password}' | base64 -d
kubectl -n argocd port-forward svc/argocd-server 8443:443
```

The store is on the volume alone unless `deploy/k3d/.env.local`, which is gitignored, sets the
`STORE_S3_*` variables from `.env.default`. Those go into the app's secret with the rest.

## Releasing

Publishing a GitHub release runs `.github/workflows/release.yml`, which builds the images and
pushes them to GHCR under the release tag. What happens next is the installation's: for ours,
the workflow opens a pull request on vivat that points prod at the release, and the docs of this
repository on the docs server too. While vivat has no docs server, it moves only prod. vivat's
[Releasing a service](https://github.com/vevcom/vivat/blob/main/docs/developers/releasing.md)
says how a deploy and a rollback work from there.

### Versions

The site shows the version it runs in its footer and lists every release with its notes at
`/versions`, under a link to the repository. These come from `versions/` at the app's root, which
is never in git. The release workflow fills it before it builds the prod image, with every
published release that is no pre-release, the release being built and the repository's address.
Both images copy it: the app shows it, and the worker, which runs the tools image, announces the
release from it once the site serves it. A build without it shows and announces no versions, and
has no link.

To fill it outside Docker, give a token that can read the repository's releases and the tag to
show as current:

```bash
GH_TOKEN=$(gh auth token) npm run versions:bake -- vevcom/omegaweb-next https://github.com v26.5.1
```

The development stack mounts only `src/` and a few files, so the app there never sees that
directory. Fill it inside the running app container instead, then restart the container, since
the app reads `versions/` once:

```bash
docker compose --env-file .env --env-file deploy/base/postgres.env -f docker-compose.dev.yml \
    exec -e GH_TOKEN="$(gh auth token)" omegaweb-next \
    npm run versions:bake -- vevcom/omegaweb-next https://github.com v26.5.1
docker compose --env-file .env --env-file deploy/base/postgres.env -f docker-compose.dev.yml \
    restart omegaweb-next
```

It lives in the container, so it is gone once `npm run docker:dev` starts the stack again.

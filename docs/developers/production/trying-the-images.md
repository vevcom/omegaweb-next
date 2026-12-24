# Trying the production images

```bash
./deploy/k3d/up.sh
```

builds the `prod` and `tools` images and runs the manifests in `deploy/` on a k3d cluster on your machine, see `deploy/README.md`. The build workflow builds the same two images on every pull request.

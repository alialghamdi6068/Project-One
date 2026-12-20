# ASTRO isolated code runner

ASTRO adds the owner-only `/code-run` command for short Python and JavaScript snippets.

## Prepare the host

Docker Engine must be installed and available to the ASTRO process. Preload the two images before using the command:

```sh
docker pull python:3.12-alpine
docker pull node:22-alpine
npm run deploy
```

## Isolation controls

Each run starts a fresh container with no network, no host-directory mounts, a read-only root filesystem, a small temporary filesystem, an unprivileged numeric user, dropped Linux capabilities, a memory limit, a CPU limit, a process limit, an eight-second timeout, and bounded output. Images are launched with `--pull=never`, so a command never downloads an image at execution time.

Only the verified ASTRO owner can use the command. If Docker is unavailable or an image is missing, ASTRO reports that no code was run.

## Limits

This is intended for small educational snippets, not untrusted production workloads or arbitrary project builds. The command does not install packages, access the network, mount the repository, or expose bot credentials. Docker and the host kernel still need to be kept updated.

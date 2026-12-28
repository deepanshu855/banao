# Banao release

Use a staging cluster and separate MongoDB databases, Redis, RabbitMQ and S3 storage for the first release. The local Skaffold profile and port 5173 continue to support development.

## Infrastructure

- Install a supported Traefik Kubernetes Ingress controller with the `websecure` entrypoint and HTTP-to-HTTPS redirect. Keep response streaming and WebSocket upgrades enabled. Configure the provider's external load balancer to allow long-lived streams and propagate client disconnects.
- Create namespaces `banao` and `banao-workspaces`. Configure a NetworkPolicy-enforcing CNI and an installed sandbox RuntimeClass such as gVisor. Use a dedicated workload node pool where appropriate. The supplied egress rules assume IPv4, CoreDNS with the standard labels, private cluster/node/metadata addresses, and public HTTPS access to S3. Adapt them to your cluster and explicitly exclude publicly routed internal ranges before admitting users. Apply workload policies before starting the control plane.
- Point the app hostname and wildcard preview DNS at ingress. Use a separate registrable domain for previews. Put `workspace-tls` and `preview-tls` certificates in `banao`; the latter covers the wildcard. Register `https://APP_HOST/api/auth/google/callback` with Google. Browser sessions stay on the app host.
- Provision the secret names and keys referenced by the existing deployment manifests using your secret manager. Scope the `aws` secret in `banao-workspaces` to workspace sync and its Undo journal. Provide a separate `aws` identity in `banao` for project deletion. It needs bucket version listing and deletion of versions and markers in the configured project bucket. Never copy development secrets into the release bundle. Configure image pull credentials in both namespaces if the registry is private, including on the resource-manager service account.
- Redis must support Lua, sets, expiry and ordinary Redis commands on a single logical database. Expiry notifications speed up cleanup when enabled. Periodic reconciliation also handles missed notifications. Size the workspace namespace quota for your cluster. The default owner limit is five simultaneous sandboxes.
- For an existing installation, preserve its database, bucket, object prefixes and signing identity for the production cutover. Drain old workspaces and let synchronization finish before switching controllers. Reopen projects to restore them in the new namespace. Keep the previous deployment and a tested storage backup available for rollback.

## Build and render

Build from the reviewed revision including new files (especially `sandbox/server/src/project-deletion.js`). Use a release registry you control. The following commands publish images and render a manifest for review.

```sh
skaffold build -p release --default-repo REGISTRY/TEAM --file-output artifacts.json
node deploy/render.mjs settings.json artifacts.json > release.yaml
kubectl --context STAGING apply --dry-run=server -f release.yaml
kubectl --context STAGING apply -f release.yaml
```

Copy the shape of `settings.example.json` and supply actual hostnames, bucket and installed RuntimeClass. The renderer requires a registry digest for every image. If the builder emits tag-only references, resolve those published tags to registry digests before rendering. Server-side dry-run requires the namespaces to exist. No secret values are rendered.

## Staging acceptance

Use two test owners and fresh disposable projects. Verify OAuth, a direct workspace refresh, file browsing, terminal input, HMR, and build/runtime Fix with AI. Stop an AI write, refresh, Continue, Undo and restore. Download a ZIP and verify exclusions. Check anonymous and other-owner denials for files, terminal, ZIP and deletion. Restore more than 1,000 stored objects. Verify deletion of current objects, older versions, delete markers and the Undo journal. Keep a second project as a control. Check the per-owner cap using concurrent starts. Keep typing in a terminal across ten minutes, then close it and verify its idle pod and Service disappear, including after a controller restart. Promote the same image digests and re-render only the environment settings after staging passes.

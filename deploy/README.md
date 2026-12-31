# Banao on single-node K3s

The release targets the existing Ubuntu EC2 node in Mumbai. Six application Deployments live in `banao`. The sandbox manager creates one Pod and one ClusterIP Service per active workspace in `banao-workspaces`. Redis admits one workspace across all owners. A namespace quota independently limits Kubernetes objects. Keep this namespace dedicated to workspaces.

## Capacity on t3a.medium

These are configured requests and limits. Host usage still needs measurement on the 2-vCPU, 4-GiB machine.

| Workload | CPU request / limit | Memory request / limit |
|---|---:|---:|
| AI orchestration | 250m / 500m | 128Mi / 256Mi |
| Auth | 100m / 250m | 64Mi / 128Mi |
| Notifications | 50m / 250m | 64Mi / 128Mi |
| Router and sandbox manager, each | 100m / 300m | 128Mi / 256Mi |
| Frontend | 20m / 200m | 32Mi / 128Mi |
| Six application Pods combined | 620m / 1800m | 544Mi / 1152Mi |
| Workspace Vite preview | 50m / 750m | 128Mi / 256Mi |
| Workspace terminal agent | 50m / 500m | 128Mi / 256Mi |
| Workspace sync sidecar | 50m / 250m | 128Mi / 256Mi |
| Application plus one running workspace | 770m / 3300m | 928Mi / 1920Mi |

The initial template copy runs first with LimitRange defaults of 50m / 500m CPU and 64Mi / 160Mi RAM. Each workspace container gets a 128Mi local ephemeral-storage request and 1Gi limit by default. The shared on-disk workspace has a 2Gi emptyDir cap. Node-level storage also holds unpacked images, container logs and K3s data. Application CPU limits can collectively exceed the available two cores. Linux, K3s, Traefik, CoreDNS, gVisor and temporary rollout Pods add demand outside the steady-state totals.

## Before publishing

- Choose a preview domain under a different registrable domain from `deepanshusharma.in`. The renderer leaves this field empty until you choose. Same-site subdomains can affect parent-domain cookies and same-site request protections. Preview sites are public to anyone who knows their URL. Keep the application session cookie host-only.
- Point only `banao.deepanshusharma.in` and `*.<chosen-preview-domain>` at the existing public ingress address. Leave the portfolio apex and its wildcard records alone. Confirm a stable EC2 public IPv4, the Traefik `websecure` entrypoint, HTTP-to-HTTPS redirect, WebSocket upgrades and streaming timeouts. Supply and renew `workspace-tls` for the app host and `preview-tls` for the preview wildcard, both in `banao`. Wildcard issuance with ACME requires DNS validation.
- Register `https://banao.deepanshusharma.in/api/auth/google/callback` in Google OAuth. The application cookie, SPA, API and terminal all use this app origin. The frontend reads the preview base from the mounted `deployment.js`.
- Retain both existing namespaces, default service accounts, pull secrets and refresh timer. Verify the existing runtime supports native restartable init containers, scheduling gates, `gvisor` and resource accounting with Systrap. The manager has its own service account. Its Role is scoped to the workspace namespace.
- Allow public HTTPS to Traefik, HTTP if needed for redirects, and administrator-only SSH. Keep management ports private. Verify the pod-to-host INPUT path and the forwarded IMDS block independently. NetworkPolicy has a same-node exception. Include the real public node IPv4 in settings. Review any additional public addresses that lead back to private services, private S3 endpoints, IPv6, nonstandard pod/service CIDRs and NodeLocal DNS against the policy before admitting users. The overlay expects IPv4, standard CoreDNS and a public S3 endpoint.
- Use dedicated production dependencies. Redis needs atomic Lua, sets, expiry, transactions and a shared logical DB for the manager and router. A standalone or compatible single-shard Redis is required by these multi-key operations. Enable expired-key notifications if available. A 30-second sweep also reconciles expired objects old enough to exceed the 600-second idle interval. Redis eviction, quota exhaustion or a terminating orphan can temporarily prevent a start. Drain old workspaces before the first cutover.

## Required names and permissions

Provision secret material separately through the operator's existing process. The renderer emits references only.

| Namespace | Secret | Required keys or purpose |
|---|---|---|
| banao | database | AUTH (mapped to AUTH_MONGO_URI), SANDBOX, REDIS_URL, RABBITMQ_URL |
| banao | jwt | JWT_SECRET |
| banao | google | GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN, EMAIL_USER |
| banao | ai-secret | GROQ_API_KEY, GEMINI_API_KEY, OPENROUTER_API_KEY. The current manifest references all three. |
| banao | aws | AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY for project deletion |
| banao-workspaces | aws | Same key names, separate S3 sync identity |
| banao | workspace-tls, preview-tls | Kubernetes TLS secrets containing tls.crt and tls.key |
| both | ecr-registry-secret | Existing image-pull authentication maintained by systemd |

The overlay supplies NODE_ENV, APP_ORIGIN, PREVIEW_DOMAIN, WORKSPACE_NAMESPACE, PROJECT_BUCKET, SANDBOX_RUNTIME_CLASS, AGENT_IMAGE, TEMPLATE_IMAGE, SYNC_AGENT_IMAGE, MAX_SANDBOXES_GLOBAL, MAX_SANDBOXES_PER_OWNER, WORKSPACE_PREVIEW_CPU_LIMIT and WORKSPACE_AGENT_CPU_LIMIT. The manager supplies PROJECT_ID and generates distinct AGENT_ACCESS_TOKEN and WORKSPACE_ACCESS_TOKEN values per Pod.

For S3, use a dedicated project bucket. The manager lists versions with `s3:ListBucketVersions` and deletes object versions and delete markers with `s3:DeleteObjectVersion`. Allow `s3:DeleteObject` for deletion without version IDs where applicable. Sync uses `s3:ListBucket` to enumerate a project and `s3:GetObject`, `s3:PutObject`, `s3:DeleteObject` on project objects and the Undo journal. The storage layout is `<projectId>/...` plus the exact key `.banao-undo/<projectId>`. Scope list actions to the bucket and applicable prefixes, and object actions to the applicable keys. Validate first-use reads of a missing journal and deletion on the actual bucket/versioning configuration. Review key-specific permissions if the bucket uses SSE-KMS. ECR pulls use the existing role-backed refresh process. The two application S3 secrets are independent of it. The current Pod definitions have no session-token or automatic workload credential rotation wiring.

The sync sidecar alone gets the S3 environment. It shares a writable volume and a network namespace with generated code. Its bearer-authenticated endpoint can write or undo files and produce ZIP archives. The agent removes its own bearer token from the terminal child environment. Pod readers can see literal per-Pod tokens, and a compromise of the sync process would expose its multi-project IAM scope. gVisor isolates the Pod from the host, while these containers still cooperate inside the Pod. Public TCP ports 80 and 443 remain available for web dependencies and S3, so arbitrary public egress and data exfiltration remain possible. Obtain an explicit decision before expanding this restricted demo to general untrusted multi-tenant use.

## Build, resolve and render on Windows

Run in PowerShell 7 from the project root after reviewing the working tree. Docker Desktop must be in Linux mode, with ECR login valid. AWS CLI needs permission to describe images in addition to the publisher's push permissions. Each invocation uses a fresh immutable version. Reuse the release directory and digest file when promoting the same images. If a build partially pushed, start the next build with a fresh version.

```powershell
$ErrorActionPreference = 'Stop'
$Registry = '334470936958.dkr.ecr.ap-south-1.amazonaws.com'
$Version = 'release-' + [DateTime]::UtcNow.ToString('yyyyMMddHHmmss') + '-' + [guid]::NewGuid().ToString('N')
$Release = Join-Path $env:TEMP "banao-$Version"
New-Item -ItemType Directory -Path $Release | Out-Null
$Settings = Join-Path $Release 'settings.json'
$config = Get-Content -Raw deploy/settings.example.json | ConvertFrom-Json
$config.previewDomain = Read-Host 'Chosen preview base domain (no wildcard or scheme)'
$config.bucket = Read-Host 'Production project bucket name'
$config.nodePublicIPv4 = Read-Host 'EC2 public IPv4'
$config | ConvertTo-Json | Set-Content -Encoding utf8NoBOM $Settings

skaffold build -p release --default-repo $Registry -t $Version --cache-artifacts=false --file-output "$Release/build.json"
if ($LASTEXITCODE) { throw 'Release build failed' }
./deploy/resolve-ecr.ps1 -Artifacts "$Release/build.json" -Version $Version -OutputFile "$Release/digests.json"
$manifest = node deploy/render.mjs $Settings "$Release/digests.json"
if ($LASTEXITCODE) { throw 'Manifest rendering failed' }
$manifest | Set-Content -Encoding utf8NoBOM "$Release/release.yaml"
```

The release builds all nine flat ECR repositories for linux/amd64. The registry resolver checks the immutable tag in each exact repository and checks any digest already returned by Skaffold. The renderer pins six container images and the three image environment variables. Seed and preview use the same `template` digest. Archive the reviewed settings, digests and manifest outside Git. The five-image ECR policy bounds how long older releases can be pulled for rollback.

## Apply the reviewed release on EC2

First install the external secrets and TLS certificates, ensure the workspace namespace is empty for initial admission, and review `release.yaml`. The following commands transfer that file and explicitly use the EC2 K3s kubeconfig via its local CLI. Use the same SSH target you normally use to administer the node.

```powershell
$Target = Read-Host 'EC2 SSH target or SSH config alias'
$RemoteFile = "banao-$Version.yaml"
scp "$Release/release.yaml" "${Target}:$RemoteFile"
if ($LASTEXITCODE) { throw 'Transfer failed' }
ssh $Target "sudo k3s kubectl apply --dry-run=server -f $RemoteFile"
if ($LASTEXITCODE) { throw 'K3s rejected the release' }
ssh $Target "sudo k3s kubectl apply -f $RemoteFile"
if ($LASTEXITCODE) { throw 'Apply failed. Inspect K3s events before retrying' }
ssh $Target "sudo k3s kubectl -n banao rollout status deployment --timeout=5m"
if ($LASTEXITCODE) { throw 'Inspect the rollout before opening traffic' }
```

## Acceptance on the deployed node

- Verify full OAuth login, a direct SPA route refresh, the first preview, terminal input, preview HMR and incremental AI SSE. Test cancellation, Continue, Undo, ZIP, notification delivery and restore after idle expiry. A passing HTTP probe only establishes that its HTTP handler responded.
- Open two fresh projects as distinct owners concurrently. Expect one workspace and a 429 for the other reservation. Test failed starts, termination, reconnection to Redis and slot reuse. Active terminal/preview sessions can keep the only slot occupied.
- Confirm the actual Pod's RuntimeClass, pull success, resource defaults and absence of a mounted API token. Confirm DNS, S3 restore/write and allowed router/manager calls. Independently verify denial of IMDS, the Kubernetes API, EC2 host listeners, private application and VPC services. Allow for the CNI's Service translation behavior. Do this before public admission.
- Measure allocatable memory, EC2 CPU credits, per-container memory, gVisor overhead, ephemeral disk use and image storage through a real cold start and AI edit. Validate a saved project across the 1,000-object boundary and deletion of versions, markers and Undo using disposable data. Keep a tested backup and the prior digest manifest. Restore the previous manifest only while its digests are retained and its data format is compatible.

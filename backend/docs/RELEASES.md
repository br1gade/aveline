# Release and promotion jobs

The repository contains CI, image publication and SSH deployment workflows.
They are configuration ready for review; no live release, registry publication,
SSH deployment or GitHub environment configuration has been executed here.
The host runbook is [DEPLOYMENT.md](DEPLOYMENT.md).

## Jobs and trust boundary

| Workflow | Trigger | Result |
|---|---|---|
| `backend.yml` | Push/PR; reusable | Parallel quality/unit, integration and HTTP checks; container/edge/pilot/backup rehearsals |
| `release.yml` | Manual on default branch | Repeats quality checks, builds and rehearses the API, backup and origin-specific web images, publishes GHCR digests and attestations, saves a nonsecret release manifest |
| `deploy.yml` | Manual on default branch | Promotes a successful release run to staging or production after manifest/provenance verification and verified SSH |

Production uses digest references, never a floating tag. Publication is serialized;
each deployment target is serialized without cancellation. Deployment validates
the successful dispatch run, repository/default branch, source commit, manifest
and all three OCI attestations before transferring tracked source. The remote
controller handles maintenance, backups, compatibility checks and migration.
Only success updates the host's `current` symlink. No automatic database rollback
or old-image restart is attempted. API and all four workers share one image.
Failed integration/HTTP suites emit bounded assertion diagnostics as GitHub check
annotations; the original test command still fails. Test results use disposable
data and contain no production credentials.
The test matrix pins Ubuntu 24.04, and integration tests explicitly select its
PostgreSQL 16 dump/restore clients to match the PostgreSQL 16 service. Newer
runner-default clients can emit settings unsupported by the target server.
Container rehearsals run independently alongside the test matrix; all four jobs
must pass. The edge rehearsal pulls a missing Caddy image before timing startup,
so a cold runner's download does not consume the readiness window.

## Validate locally before pushing

Use `npm run ci:local` and install `npm run ci:install-hook` once per clone.
GitHub and local CI share `scripts/ci-job.mjs`; the local runner snapshots the
exact committed tree and provisions isolated services. A complete 24-hour proof
lets the pre-push hook reuse unchanged results. See [LOCAL_CI.md](LOCAL_CI.md).

## Configure GitHub once

1. Protect the default branch and require the quality, integration, HTTP and
   container checks. Require review for workflow changes; restrict who can dispatch releases.
2. Create environments `release`, `staging` and `production`. Set required reviewers,
   prevent self approval where available, and restrict deployment branches to the
   default branch. The workflow names alone do not install these protections.
3. Allow GHCR publication and artifact attestations for this repository. Release
   job permissions are scoped to contents read, packages write, OIDC and attestation
   write; the deployment job uses read access only. Grant private-package read
   access to the deployment token/host as appropriate; use separate host read credentials.
4. Add the following environment settings for **each** staging/production target.

| Type | Name | Value |
|---|---|---|
| Variable | `DEPLOY_HOST` | SSH hostname, without protocol or options |
| Variable | `DEPLOY_USER` | Dedicated Unix operator with Docker access |
| Variable | `DEPLOY_ROOT` | Absolute release root, e.g. `/opt/aveline` |
| Variable | `DEPLOY_PROFILE` | Absolute private profile, e.g. `/etc/aveline/production` |
| Variable | `DEPLOY_PROJECT` | Exact profile project, e.g. `aveline-production` |
| Secret | `DEPLOY_SSH_KEY` | Dedicated deployment private key |
| Secret | `DEPLOY_KNOWN_HOSTS` | Host public key verified through an independent trusted channel |

Never populate known_hosts by blindly trusting an in-job `ssh-keyscan`. Host
identity checking is strict; a mismatch stops promotion. Secrets/configuration
for SMTP, databases, Garage, journal and Restic remain on the host, not in the
release manifest or source archive. GitHub artifact retention is 90 days for the
small nonsecret manifest; retain release evidence longer under your own policy.

## Prepare the host

Install Linux, Node 24+, Docker Engine/Compose 2.30+, Bash, `flock`, OpenSSH and
GNU tar/coreutils. Provision the dedicated user, authorized public key, private
profile and writable release root. Run the wizard as that user and give it
ownership of both directories. Docker group access grants host-level
capabilities; restrict this account accordingly. The workflow requires normal
SSH/SCP and outbound registry access; it does not install a runtime or alter the
firewall. Configure host read credentials if GHCR images are private.

Create the production profile following DEPLOYMENT. Verify domains, SMTP, storage,
backup credentials, registry login and disk capacity. Use distinct release roots, profiles, projects and volumes for staging and
production; prefer separate hosts. Do not generate new
credentials for existing populated volumes. Configure off-host privacy-journal
preservation independently of ordinary recovery sets.

## Release and promote

1. Merge reviewed source to the default branch. Dispatch **Build and publish
   reviewed release** with the staging app and media HTTPS origins. Approve the
   `release` environment when prompted.
2. The successful run's manifest binds the source commit, origins and three
   image digests to the run ID. The web build sets the app and media origins
   and uses relative browser API requests. The optional support email, phone,
   WhatsApp and Telegram inputs and the website address are compiled into the
   web image too; set the support contacts before the pilot (design C-54). Every
   one of these build arguments is public.
3. Run **Deploy an attested release** with that run ID, target `staging`, and
   its exact Compose project name. Approve the environment, then verify health,
   real-browser workflows, worker queues, mail and backup evidence.
4. Build from the same reviewed source with the production app and media origins.
   The client compiles its origins into the web image, so each origin pair has
   a separate release run. Compare the source commit with the staging evidence
   and deploy the production run during the agreed maintenance window.
5. Verify public HTTPS, guest/account workflows, all worker healthchecks and
   off-host monitoring. Install the reviewed host timer/recovery units separately.

The host's private `release-state.json` records current/previous images;
`deployment-attempt.json` records the most recent stage/result. A failed attempt
keeps its source directory and protected logs for diagnosis and leaves `current`
pointing at the last successful source. Check actual container/database state
before retrying: migrations may already have changed the schema. `rollback-plan`
is informational; all rollback attempts must pass reader and journal preflight.
Do not replace the database with an older snapshot as a release rollback.

Official platform references: [Compose raw env files](https://docs.docker.com/reference/compose-file/services/#env_file),
[deployment environments](https://docs.github.com/en/actions/concepts/workflows-and-actions/deployment-environments),
[artifact attestations](https://docs.github.com/en/actions/how-tos/secure-your-work/use-artifact-attestations/use-artifact-attestations).

Not yet completed: release/deploy Actions execution, actual reviewer/secret/registry setup,
provisioning, external alerting and remote restore/production acceptance.
Multi-host orchestration and zero-downtime rollout remain outside this stack.


Free-pilot release update (12 December 2026): publishing now depends on both
reusable backend and frontend verification workflows for the same revision.
Deploy the coordinated Noto-theme client/backend change with reader floor 6.
Recovery acceptance records the exact API, backup and web images used for
migration/replay; old release state cannot silently select another candidate.

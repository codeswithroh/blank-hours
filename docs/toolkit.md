# How the AWS Agent Toolkit was used

## 28 December 2026

| Tool | Version |
| --- | --- |
| Claude Code plugin `aws-core@claude-plugins-official`, which includes the Amplify skill | 1.4.0 |
| AWS CLI | 2.44.8 |
| `@aws-amplifygen3/backend-client-js` | 1.0.0 |

- Used the skill's guidance to choose Amplify's Postgres backend, and to keep tables public to read with row level security.
- Ran `aws amplifygen3 local init --type fullstack --app blank-hours`, which created `amplify.jsonc`.
- Wrote the four files in `migrations/` in the layout the skill describes.
- Tried `aws amplifygen3 local run` several times. First our network blocked the host it uses to verify its container image. Once that was open, the public image registry answered with HTTP 429, too many requests. We did not skip the verification. We tested against plain Postgres 17 and PostgREST instead, which is what `local/compose.yaml` starts.

Nothing had been deployed to AWS on this date.

## 1 January 2027

AWS CLI 2.44.11, signed in with `aws login`.

- `aws amplifygen3 deploy` published a preview in 1 minute 56 seconds (deployment `ylaem6rz23`).
- `aws amplifygen3 deploy -e production` published https://blank-hours.amplify.app in 2 minutes (deployment `fvfvf113fx`). Both applied the migrations.
- `npm run cloud production ...` loaded 224,446 station-hours in 3 minutes 24 seconds and rebuilt 11,217 blank ones in about 11 minutes. The accuracy test took 15 minutes and matched the local numbers.
- `aws amplifygen3 db lint` found nothing on either environment. It skipped the function checks because `plpgsql_check` is not installed.
- Two updates followed the same day. `z0755diabv` counted near-zero readings as faulty and switched off email sign-up, which the site does not use. `jgqam2l4sh` stopped each rebuild from scanning the whole readings table. On the live site the slowest of 21 test rebuilds fell from 1.70 to 1.23 seconds, with identical results.

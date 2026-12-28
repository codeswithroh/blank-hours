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
- `aws amplifygen3 local run` could not verify its container images from our build machine because the network blocked the signature host. We did not switch the check off. We tested against plain Postgres 17 and PostgREST instead, which is what `local/compose.yaml` starts.

Nothing had been deployed to AWS on this date.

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

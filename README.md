# Deploy to Figala

A GitHub Action that uploads a folder to [Figala](https://figala.dev), builds it, waits until the new version is live and
hands its address to the next step. If the build or the start fails, the workflow fails with the reason, and the version that
was live before keeps running.

```yaml
# .github/workflows/deploy.yml
name: Deploy
on:
  push:
    branches: [main]

concurrency: deploy-production

jobs:
  deploy:
    runs-on: ubuntu-latest
    permissions:
      contents: read
    steps:
      - uses: actions/checkout@v7
      - uses: getfigala/deploy-action@v1
        id: figala
        with:
          token: ${{ secrets.FIGALA_TOKEN }}
          project: my-app
      - run: curl --fail --silent --show-error --output /dev/null "$URL"
        env:
          URL: ${{ steps.figala.outputs.url }}
```

## Setup

1. Deploy the project once, from your computer (`npx figala deploy`) or in the [dashboard](https://figala.dev/dashboard).
2. In the dashboard, under **API tokens**, create a token with the **Deploy** permission, for this one project.
3. In the GitHub repository, under **Settings → Secrets and variables → Actions**, save it as `FIGALA_TOKEN`.

You may not need this action: with the repository [connected to Figala](https://figala.dev/docs/previews), every push deploys
without a workflow, and on Pro and Business every pull request can get its own preview. The action is for when your tests should pass first, when the
workflow makes the files, or when you deploy one folder of a larger repository.

## Inputs

| Input | Default | |
|---|---|---|
| `token` | | A Figala API token, from a repository secret. Required. |
| `project` | | The short name or id of a project that exists. Required. |
| `directory` | `.` | The folder to deploy, relative to the workspace. |
| `service` | the primary one | The service to deploy to, for a project with more than one. |
| `environment` | `production` | The environment to deploy to. |
| `timeout` | `2400` | Seconds to wait until the new version is live. The deployment itself goes on after that. |

## Outputs

| Output | |
|---|---|
| `url` | The address of the service. Empty for a worker or a cron job. |
| `deployment-id` | The id of the deployment. |
| `status` | `live`, or the reason code of the failure, for example `deploy.build_failed`. The codes are in [the docs](https://figala.dev/docs/errors). |

The job summary shows the project, the address and, on a failure, the reason.

## Good to know

- **Your build output.** The upload follows `.gitignore` and `.figalaignore`. If the workflow builds the files, and `.gitignore` leaves them out, they
  do not get uploaded; let Figala build them instead, or deploy the output folder with `directory`.
- **`.env` files are not uploaded.** Set variables on the project: `figala env set`, or the dashboard.
- **Logs stay in Figala.** The workflow log of a public repository is public, so the action prints the command that shows your
  build log or app log, and not the lines themselves.
- **Pull requests from forks** do not get secrets, so the action stops there with `token.missing`.
- **Nothing is downloaded at run time.** The action runs on the Node.js 24 of the runner with the Figala CLI that is in this
  repository, [unchanged from npm](cli/README.md).

## License

MIT. Made by the team behind Figala. Questions: open an issue, or write to support@figala.dev.

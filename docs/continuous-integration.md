# Continuous integration

The [CI workflow](../.github/workflows/ci.yml) runs on pushes to every branch, including `master`, and on pull requests when opened, reopened, or updated. View the three job results in GitHub Actions. Both application jobs check out `github.sha`. For a push, that is the exact pushed commit. For a pull request, it is GitHub's test merge commit. [GitHub Actions events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)

CI uses Node.js 22.22.3, the version in the [production Dockerfile](../Dockerfile). The frontend and backend install from their committed lockfiles on separate runners. The checkout token has read-only contents access and credentials are removed after checkout. The workflow uses full commit SHAs for its Actions dependencies. The gate job has no token permissions.

## Checks and local commands

Run these from the repository root with Node.js 22.22.3 in a clean copy without private environment files or database variables.

```bash
npm --prefix front-end ci --no-audit --no-fund
npm --prefix back-end ci --no-audit --no-fund
npm --prefix front-end run lint
npm --prefix front-end run build
node --test --experimental-test-isolation=none 'front-end/test/*.test.js'
NODE_ENV=test npm --prefix back-end test -- --forbid-only --forbid-pending
actionlint .github/workflows/ci.yml
```

The local Node command selects the same test files as CI. CI imports those files directly with `node --test-reporter=tap --input-type=module` and checks for at least one passing test in the TAP summary. This catches empty discovery and avoids Node's behavior of treating an empty file as a passing test. Bash preserves test failures even when other tests pass and the output is piped through `tee`.

The backend uses [Mocha's unit configuration](../back-end/.mocharc.json), which discovers `test/*.test.js` and enables `fail-zero`. CI also passes `--forbid-only` and `--forbid-pending` so focused or skipped tests fail the job. These tests use local fixtures and mocked persistence. Atlas integration and browser suites run separately. [Backend testing guide](../back-end/TESTING.md)

**Required CI checks** runs after both application jobs even when one is skipped or fails. The gate passes only when both job results are `success`. [GitHub job results](https://docs.github.com/en/actions/reference/workflows-and-actions/contexts#needs-context)

## Contract with the future release workflow

Keep the name `CI` and the path `.github/workflows/ci.yml` stable. The future protected release workflow will subscribe to completed runs of `CI`. PR #300's `deployment/ci-revision` helper validates the approved numeric workflow ID, the repository and head repository, a successful completed `push` to `master`, the full `head_sha`, and the run number. It returns that run number and SHA. A successful pull request or feature-branch push is ineligible. CI performs verification only and uses no deployment credentials or publishing permissions. [PR #300 integration contract](https://github.com/agile-students-fall2026/generic-mern-stack-project-doin/blob/2c047e409ed47f54a07de51241a87f4596ad5e06/docs/continuous-deployment.md) · [GitHub workflow completion events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#workflow_run)

## Verification on December 13, 2026

| Local check | Observed result |
| --- | --- |
| `actionlint .github/workflows/ci.yml` | Passed with actionlint 1.7.12. |
| Both `npm ci` commands | Passed in a fresh source copy with empty npm caches using Node 22.22.3 and npm 10.9.8. Both lockfiles matched the checkout byte for byte. |
| Frontend lint, production build, and Node tests | Lint and build passed. Seven tests passed with the workflow's exact test step. |
| Backend unit suite and network trace | 678 passed. The environment had no database URI or private env file. All IP connections were to loopback. |
| Deliberate check failures | Frontend lint, build and a failing test alongside passing tests each exited 1. A deliberate backend assertion failure also exited 1. Empty frontend discovery, an empty frontend test file, a frontend suite with every test skipped and zero matching backend tests were rejected. |
| Required job gate and release eligibility | Ran the gate shell with all 16 combinations of success, failure, skipped and cancelled. Only two successes passed. Passed the modeled workflow conclusions to the byte-identical PR #300 helper at `2c047e4` using synthetic events. It accepted only a successful same-repository `master` push from the approved workflow and returned its exact run number and SHA. It rejected the other 15 gate outcomes and 12 additional ineligible or malformed events. |
| Backend test selection guards | With both guards enabled, the complete suite passed all 678 tests. An all-skipped suite, an accidental `it.only`, an empty suite and a failing assertion each exited 1. The gate also exited 1 when given each backend failure and a successful frontend result. Actionlint 1.7.12 passed again. |

## GitHub-hosted verification pending

1. After the CI change reaches GitHub, check a feature-branch push and PR open or update in Actions. Confirm all three jobs are visible. With team authorization, use a temporary test branch to observe a deliberate failure and a skipped required job produce a failed workflow conclusion.
2. After the workflow is on `master`, verify a normal `master` push. Compare both checkout logs and the run's `head_sha` with the full SHA of that push. Record the workflow ID, run ID, run number, SHA, and conclusion for the future release integration.
3. Evaluate a copy of the real completed-run metadata against the PR #300 helper as a dry run before any deployment activation.

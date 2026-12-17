# Release

## Summary

The [CI workflow](../.github/workflows/ci.yml) publishes the app to the `github-pages` environment after the checks on `main` pass. The workflow reads the site path from GitHub Pages and tests the production build at that path before publishing the artifact. [Open Resume Builder](https://pouryatak.github.io/JSON-resume-builder/)

## Branching and versioning

A push to `main` publishes that commit after verification. The **CI** workflow can also be run manually from `main`. Each release corresponds to the commit shown in that workflow run.

## Pipeline

| Job | Trigger | What it does |
| --- | --- | --- |
| `verify` | Push, pull request, or manual run | Installs locked dependencies, runs lint, typecheck, unit tests, and Playwright on the production build. |
| `deploy` | Successful `verify` on a push or manual run from `main` | Publishes the verified `dist/` artifact to GitHub Pages. |

## Environments

Production uses the repository’s default GitHub Pages domain and HTTPS. The publishing source in **Settings → Pages** is **GitHub Actions**. [GitHub Pages publishing sources](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Verify after release

1. Confirm that `verify` and `deploy` succeeded in [GitHub Actions](https://github.com/PouryaTak/JSON-resume-builder/actions).
2. Open the production URL from the deployment. Confirm the sample preview renders and the extraction check passes.
3. Use **Download PDF** to verify the sample downloads and its text is selectable.

## Rollback

Revert the faulty commit on `main` while keeping the Pages workflow in place. The normal pipeline will verify and publish the reverted version. Repeat the production checks after deployment.

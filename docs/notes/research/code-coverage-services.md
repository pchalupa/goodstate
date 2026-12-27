# Free code coverage reporting on GitHub pull requests

Researched **2026-12-27** for a public repository on a personal account: a pnpm monorepo tested with Vitest 5 and v8. Vitest already fails CI below 70% line coverage, so I looked for reporting and counted gates as a bonus. Sources are the vendors' own pages, the actions' repositories, GitHub's API, and comments on public pull requests. I didn't run any of these tools. **Inference** marks my own conclusions.

"Patch coverage" means the coverage of only the lines a pull request changes. "OIDC" means the job signs in with a short-lived GitHub token, so there's no secret to store.

## Recommendation

**Use [octocov][oc], which runs inside GitHub Actions.** Three things decide it:

- **It shows what's missing.** One comment has total coverage, the change against `main`, and patch coverage ([example][oc-pr]).
- **No service gets access to the repository.** It needs no account, app or secret, only [three permissions for the job's own token][oc-action]. There's also no free plan that a vendor could change.
- **It works in a setup like ours.** [gqlkit](https://github.com/izumin5210/gqlkit/blob/a8b23e976f472b3311b7a57d7f3cbc05cbcc3443/.octocov.yml) is a pnpm monorepo on a personal account with Vitest 5 and v8, and octocov [commented there on 2026-12-27](https://github.com/izumin5210/gqlkit/pull/518).

It has three costs:

- **A run on `main`.** octocov compares with a report that the run on `main` [stores as an artifact][oc], and our [test workflow](../../../.github/workflows/pull-request.yml) so far runs only on pull requests. GitHub deletes artifacts of public repositories [after 90 days at most](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository), so there's no long history.
- **Extra work for forks.** A pull request from a fork gets [the job summary but no comment][oc], because [its token is read-only][gh-forks]. navidrome adds the comment with [a second workflow](https://github.com/navidrome/navidrome/blob/88db1386c40e13f249e25e905dcda0a1200a7e65/.github/workflows/coverage-on-pr.yml) ([example](https://github.com/navidrome/navidrome/pull/6864#issuecomment-8123470444)).
- **Trust in one person.** [Most commits](https://github.com/k1LoW/octocov/graphs/contributors) come from one author, and the action downloads the latest binary unless you [set `version` and `checksum`](https://github.com/k1LoW/octocov-action/blob/v1.5.2/action.yml). Set both.

**Runner-up: [`davelosert/vitest-coverage-report-action`][va].** It's made for Vitest and needs no service either. It comes second because it has no patch figure, and you have to pass it the summary file from `main` yourself.

**Best hosted service: Coveralls.** It's the only established one that shows all three figures on a new free account and also comments on pull requests from forks without a secret.

**What would change the answer.** If you want a dashboard with long history, or you get many pull requests from forks, take Coveralls. If you have a Codecov account from before February 2025, check it first. It may still show total and change, which new accounts don't get, and then Codecov is the least work.

## Comparison

None of these was discontinued, and all are free for public repositories. They're ordered by fit.

| Option              | Free plan, limit                                       | Figures on the PR                      | Shown as                                 | Can fail on                       | Secret                      | PRs from forks                  | Per package                  | Access                              | Action, latest release                          |
| ------------------- | ------------------------------------------------------ | -------------------------------------- | ---------------------------------------- | --------------------------------- | --------------------------- | ------------------------------- | ---------------------------- | ----------------------------------- | ----------------------------------------------- |
| **octocov**         | [No plan][oc]                                          | [Total, change, patch][oc-pr]          | [Comment, job summary][oc]               | [Minimum, drop, patch][oc]        | [None][oc-action]           | [Job summary only][oc]          | [One comment each][oc]       | [Job token][oc-action]              | [1.5.2, 2026-07-27][oc-rel]                     |
| **Vitest action**   | [No plan][va]                                          | [Total, change][va]                    | [Comment, job summary][va]               | [Nothing][va]                     | [None][va]                  | [Needs a second workflow][va]   | [One comment each][va]       | [Job token][va]                     | [2.13.2, 2026-11-03][va-rel]                    |
| **Coveralls**       | [Open Source][cv-price]                                | [Total, change, patch][cv-pr]          | [Comment, status][cv-notif]              | [Minimum, drop][cv-notif]         | [None][cv-readme]           | [Yes][cv-fork]                  | [One upload each][cv-readme] | [App reads code][cv-app]            | [2.3.8, 2026-07-27][cv-rel]                     |
| **OtterWise**       | [Basic, 6 months of history][ow-price]                 | [Total, change, patch][ow-pr]          | [Comment, status, annotations][ow-price] | [Minimum, drop, patch][ow-status] | [Token][ow-gha]             | No                              | [One upload each][ow-gha]    | [No code][ow-app]                   | [1.0.3, 2026-05-14][ow-rel]                     |
| **DeepSource**      | [Open Source][ds-price], [1,000 runs a month][ds-bill] | [Total, change, patch][ds-pr]          | [Comment, check][ds-settings]            | [Minimum, patch][ds-settings]     | [None with OIDC][ds-track]  | No                              | [Paid][ds-bill]              | [Writes code][ds-app]               | [CLI][ds-track], or [1.1.3, 2025-07-17][ds-rel] |
| **Qlty Cloud**      | [Free, 1,000 minutes a month][ql-plans]                | [Total, change, patch][ql-status]      | [Comment, status][ql-plans]              | [Drop, patch][ql-status]          | [None with OIDC][ql-tokens] | [No][ql-tokens]                 | [Paid][ql-plans]             | [Writes code and workflows][ql-app] | [2.8.1, 2026-11-24][ql-rel]                     |
| **Codacy**          | [Open Source][cd-price]                                | [Total, change, patch][cd-pr]          | [Check][cd-gh], [comment][cd-pr]         | [Drop, patch][cd-gates]           | [API token][cd-cov]         | No                              | Not stated                   | [Clones code][cd-perms]             | [1.3.0, 2022-01-19][cd-rel]                     |
| **Codecov**         | [Developer][cc-price], [6 months of history][cc-faq]   | [Patch only][cc-price] on new accounts | [Comment, check][cc-start]               | [Patch][cc-start]                 | [None][cc-tokens]           | [Yes][cc-tokens]                | [Patch checks][cc-comp]      | [Reads code][cc-app]                | [7.2.0, 2026-12-23][cc-rel]                     |
| **SonarQube Cloud** | [OSS][so-plans]                                        | [Patch only][so-pr]                    | [Comment, check][so-prdoc]               | [Patch][so-prdoc]                 | [None with OIDC][so-gha]    | [Needs three workflows][so-gha] | [One project each][so-gha]   | [Reads code][so-app]                | [9.0.0, 2026-12-16][so-rel]                     |

- **Forks:** "No" means the job [can't read secrets][gh-forks] or [get an OIDC token][ql-tokens]. The docs of OtterWise, DeepSource and Codacy don't mention forks, so their "No" is an inference.
- **Report formats don't decide anything.** The Vitest action reads [`json-summary` and `json`][va]. The others read LCOV: [octocov][oc], [Coveralls][cv-readme], [OtterWise](https://getotterwise.com/docs/general/supported-formats), [DeepSource](https://deepsource.com/docs/platform/reference/code-coverage), [Qlty](https://docs.qlty.sh/coverage/formats), [Codacy][cd-cov], [Codecov](https://docs.codecov.com/docs/supported-report-formats), [SonarQube](https://docs.sonarsource.com/sonarqube-cloud/analyzing-source-code/test-coverage/javascript-typescript-test-coverage).
- **All of them compare with a coverage run on `main`:** see [Coveralls](https://docs.coveralls.io/build-types), [OtterWise][ow-gha], [Qlty](https://docs.qlty.sh/cloud/troubleshooting-default-branch-coverage), [Codacy][cd-cov], [Codecov][cc-faq], [SonarQube][so-prdoc]. DeepSource can [reuse the merged pull request's report][ds-settings] instead.

## What the table can't show

### octocov and the Vitest action

- **octocov setup:** add `lcov` to Vitest's [coverage reporters](https://vitest.dev/config/coverage), because it isn't a default. Run octocov in its own job, as in [its README example][oc], so the job that installs dependencies stays read-only. Raise the 30-second `timeout` if the stored report takes long to find, [navidrome uses five minutes](https://github.com/navidrome/navidrome/blob/88db1386c40e13f249e25e905dcda0a1200a7e65/.octocov.yml). Keep one report for the whole repository, because splitting it means [one comment per package](https://github.com/vimeejs/vimee/pull/58). Patch coverage is young, it [arrived in September 2026](https://github.com/k1LoW/octocov/releases/tag/v0.76.0).
- **Vitest action:** it lists the changed files with links to their uncovered lines. Its README gets the comparison file by [running the tests twice][va], once on `main`. It shows our 70% as the target, but it finds that number [with a regular expression][va], so keep it written directly in `vitest.config.mts`.

### Coveralls

- Avoid the default integration. It comments through a `coveralls` user that you [invite with write access][cv-readme], and on a personal repository [every collaborator can push](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/repository-access-and-collaboration/permission-levels-for-a-personal-account-repository). The GitHub App avoids this, but you have to [ask support to turn it on](https://github.com/lemurheavy/coveralls-public/issues/1819#issuecomment-5028337765). That was [still true in October](https://github.com/lemurheavy/coveralls-public/issues/1861#issuecomment-6454926422), and staff say the app [will become mandatory](https://github.com/lemurheavy/coveralls-public/issues/1852#issuecomment-5227401861).
- On forks, total and change work but the patch figure often doesn't. In recipe-scrapers, fork pull requests [2131][cv-fork], [2105](https://github.com/hhursev/recipe-scrapers/pull/2105) and [2078](https://github.com/hhursev/recipe-scrapers/pull/2078) changed source files, and all got "No coverable lines changed". The [bug report](https://github.com/lemurheavy/coveralls-public/issues/1743) has been open since January 2024. [Another project's fork](https://github.com/petl-developers/petl/pull/1002) did get a figure.
- An [outage in February 2026](https://status.coveralls.io/incidents/pdbt7vdzlvpj) lasted three days, and the action [fails the job by default][cv-readme] when it can't upload. Set `fail-on-error: false`. Coveralls keeps per-file reports of public repositories [for six months, and build totals forever](https://coveralls.io/terms).

### OtterWise

This is the only extra service I found that fits. On paper it has the best free plan, and its app [can't read code][ow-app]. But it's tiny. It commented on [116 public pull requests](https://api.github.com/search/issues?q=commenter:otterwise-otto%5Bbot%5D+type:pr+is:public+created:%3E%3D2026-10-01) created since October, and Coveralls on [about 54,000](https://api.github.com/search/issues?q=commenter:coveralls+type:pr+is:public+created:%3E%3D2026-10-01). I wouldn't depend on it.

### DeepSource

It's a code review product, and coverage is one part of it. Its app [has write access to code][ds-app], while [its docs](https://deepsource.com/docs/platform/support/permissions) list read access and one writable config file. OIDC works through [its CLI][ds-track], the action still [needs a stored secret](https://github.com/deepsourcelabs/test-coverage-action#readme). Harness [bought it in September 2026](https://deepsource.com/blog/deepsource-joins-harness) and says its features will become part of the Harness platform "over time". Splitting by package needs the Team plan, which [personal accounts can't have][ds-bill].

### Qlty Cloud

It replaced Code Climate Quality, and [the old address](https://codeclimate.com/quality) now leads there. The app wants [write access to code, actions and workflows][ql-app]. I think that's too much for a repository that publishes npm packages. When the minutes run out, [analysis pauses until the next month](https://docs.qlty.sh/cloud/billing/free). In 2026 Qlty disclosed that [login tokens of its CLI were written to a server log](https://docs.qlty.sh/changelog), and that its action [could run an unverified binary](https://github.com/qltysh/qlty-action/security/advisories/GHSA-rc3f-9qx5-2fj5). It fixed both.

### Codacy

It reports coverage [only after its own static analysis finishes][cd-cov], so you take the whole product. The docs say the pull request comment is [only for paid plans][cd-gh]. The pricing page says Team is ["free forever for open-source projects"][cd-price], and [a public personal repository][cd-pr] does get the comment. The upload token gives [owner permissions][cd-cov] on your Codacy projects.

### Codecov

- New free accounts get patch coverage only. The [pricing page][cc-price] marks project coverage as missing from the open-source plan, while the [quick start][cc-start] and [FAQ][cc-faq] say only the Team plan lacks it. Codecov's own code agrees with the pricing page. Since [February 2025](https://github.com/codecov/codecov-api/commit/1776e653f22ab17055661912691a1e4935dd502d) the default free plan [is in the Team tier](https://github.com/codecov/umbrella/blob/17a6108bff56307b0ebd7d20fa1bb579296c8cd9/apps/codecov-api/core/management/commands/codecovPlans-Jan25.csv), which [has no project coverage](https://github.com/codecov/umbrella/blob/17a6108bff56307b0ebd7d20fa1bb579296c8cd9/apps/codecov-api/core/management/commands/codecovTiers-Jan25.csv).
- Real pull requests agree too. I checked recent pull requests in 947 public repositories that use Codecov. 19 of these belong to personal accounts created since March 2025 and ask for project coverage in `codecov.yml`. None got it ([example](https://github.com/Czarnak/tia-portal-mcp/pull/315)). Of 256 such repositories on personal accounts from before 2025, 152 got it ([example](https://github.com/ndelangen/dunezone/pull/3207)).
- Harness [bought Codecov in June 2026](https://about.codecov.io/blog/a-new-chapter-for-codecov/) and promises to keep it free for public repositories. In 2021 attackers changed its upload script and [could read CI secrets for two months](https://about.codecov.io/security-update/). In June 2026 a missing signing key [broke uploads](https://status.codecov.com/incidents/3tyvhnpyxnk8) until users upgraded the action. New accounts [need no upload token][cc-tokens] for public repositories, though the [action's README](https://github.com/codecov/codecov-action/blob/v7.2.0/README.md) still asks for one. Its line annotations [will be retired](https://docs.codecov.com/docs/github-checks).

### SonarQube Cloud

A pull request is checked [only against conditions on new code][so-prdoc], and the comment shows only ["Coverage on New Code"][so-pr]. Custom conditions are free on the OSS plan according to the [plan page][so-plans], while the [quality gate page](https://docs.sonarsource.com/sonarqube-cloud/standards/managing-quality-gates/introduction-to-quality-gates) lists them only for Team and Enterprise. The scan action had [two](https://github.com/SonarSource/sonarqube-scan-action/security/advisories/GHSA-f79p-9c5r-xg88) [injection bugs](https://github.com/SonarSource/sonarqube-scan-action/security/advisories/GHSA-5xq9-5g24-4g6f) in 2025, both fixed.

I left out CodeScene, because its free edition [covers only repositories owned by organizations](https://codescene.com/resources/faq).

## Not confirmed

- Whether the owner has a Codecov account from before February 2025, and whether Codecov turns on project coverage for a new free account if asked. My evidence is its code and other people's pull requests, not a test account.
- Whether Coveralls still enables its GitHub App only by email. The last staff answer I found is from 2026-10-27. The end date of the old integration and an upload limit for public repositories aren't stated.
- Whether SonarQube's OSS plan accepts personal accounts. The docs describe [importing one](https://docs.sonarsource.com/sonarqube-cloud/administering-sonarcloud/managing-organization/creating-organization/importing-github-organization), but [the same question](https://community.sonarsource.com/t/introducing-the-new-free-oss-plan-in-sonarqube-cloud/176923) in the announcement thread has no answer.
- Which plan the Codacy example is on. It could be a paid one.
- How long SonarQube, Codacy and DeepSource keep history on the free plan. I didn't find it stated.
- How octocov handles this repository's own LCOV report, because I didn't run it.

[oc]: https://github.com/k1LoW/octocov/blob/v0.83.5/README.md
[oc-pr]: https://github.com/k1LoW/octocov/pull/824
[oc-action]: https://github.com/k1LoW/octocov-action#readme
[oc-rel]: https://github.com/k1LoW/octocov-action/releases/tag/v1.5.2
[va]: https://github.com/davelosert/vitest-coverage-report-action/blob/v2.13.2/README.md
[va-rel]: https://github.com/davelosert/vitest-coverage-report-action/releases/tag/v2.13.2
[cv-price]: https://coveralls.io/pricing
[cv-pr]: https://github.com/hbmartin/react-mentions-ts/pull/435
[cv-notif]: https://docs.coveralls.io/app-notifications
[cv-readme]: https://github.com/coverallsapp/github-action/blob/v2.3.8/README.md
[cv-fork]: https://github.com/hhursev/recipe-scrapers/pull/2131
[cv-app]: https://api.github.com/apps/coveralls-official
[cv-rel]: https://github.com/coverallsapp/github-action/releases/tag/v2.3.8
[ow-price]: https://getotterwise.com/pricing
[ow-pr]: https://github.com/agslima/file-server-management/pull/522
[ow-status]: https://getotterwise.com/docs/features/status-checks
[ow-gha]: https://getotterwise.com/docs/ci-providers/github-actions
[ow-app]: https://api.github.com/apps/otterwise-otto
[ow-rel]: https://github.com/getOtterWise/github-action/releases/tag/v1.0.3
[ds-price]: https://deepsource.com/pricing
[ds-bill]: https://deepsource.com/docs/platform/reference/billing
[ds-pr]: https://github.com/kardelitaitu/kasirmu/pull/168
[ds-settings]: https://deepsource.com/docs/platform/dashboard/repository/settings
[ds-track]: https://deepsource.com/docs/platform/getting-started/track-code-coverage
[ds-app]: https://api.github.com/apps/deepsource-io
[ds-rel]: https://github.com/deepsourcelabs/test-coverage-action/releases/tag/v1.1.3
[ql-plans]: https://docs.qlty.sh/cloud/billing/plans
[ql-status]: https://docs.qlty.sh/coverage/commit-statuses
[ql-tokens]: https://docs.qlty.sh/coverage/tokens
[ql-app]: https://docs.qlty.sh/cloud/github-app
[ql-rel]: https://github.com/qltysh/qlty-action/releases/tag/v2.8.1
[cd-price]: https://www.codacy.com/pricing
[cd-pr]: https://github.com/jaysbeekay/Hearth/pull/1058
[cd-gh]: https://docs.codacy.com/repositories-configure/integrations/github-integration/
[cd-gates]: https://docs.codacy.com/repositories-configure/adjusting-quality-gates/
[cd-cov]: https://docs.codacy.com/coverage-reporter/
[cd-perms]: https://docs.codacy.com/getting-started/which-permissions-does-codacy-need-from-my-account/
[cd-rel]: https://github.com/codacy/codacy-coverage-reporter-action/releases/tag/v1.3.0
[cc-price]: https://about.codecov.io/pricing/
[cc-faq]: https://docs.codecov.com/docs/frequently-asked-questions
[cc-start]: https://docs.codecov.com/docs/quick-start
[cc-tokens]: https://docs.codecov.com/docs/codecov-tokens
[cc-comp]: https://github.com/oaslananka/easyeda-mcp-pro/pull/1390
[cc-app]: https://api.github.com/apps/codecov
[cc-rel]: https://github.com/codecov/codecov-action/releases/tag/v7.2.0
[so-plans]: https://docs.sonarsource.com/sonarqube-cloud/administering-sonarcloud/managing-subscription/subscription-plans
[so-pr]: https://github.com/abelserradev/backend_gastosmobile/pull/274
[so-prdoc]: https://docs.sonarsource.com/sonarqube-cloud/analyzing-source-code/pull-request-analysis
[so-gha]: https://docs.sonarsource.com/sonarqube-cloud/analyzing-source-code/ci-based-analysis/github-actions-for-sonarcloud
[so-app]: https://api.github.com/apps/sonarqubecloud
[so-rel]: https://github.com/SonarSource/sonarqube-scan-action/releases/tag/v9.0.0
[gh-forks]: https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows

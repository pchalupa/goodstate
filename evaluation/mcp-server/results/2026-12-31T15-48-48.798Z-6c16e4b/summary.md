# MCP server evals

Claude Code 2.1.358 on commit 6c16e4b6 (feat/store-mcp-server) with uncommitted changes, started 2026-12-31T15:48:48.798Z.

Calls, refused calls, characters read and seconds are the average of a task's runs. Guarded counts the patches with an index that have a `test`.

## claude-opus-5-6

**54 of 54 runs passed: 100%** (95% interval 93% to 100%), for 2.188 USD.

| Task               | Kind               | Passed | Calls | Refused | Read  | Guarded | Seconds | USD   |
| ------------------ | ------------------ | ------ | ----- | ------- | ----- | ------- | ------- | ----- |
| `open-high`        | question           | 3 of 3 | 2     | 0       | 3,070 |         | 4.1     | 0.031 |
| `clara-now`        | question           | 3 of 3 | 3     | 0       | 3,778 |         | 4.1     | 0.037 |
| `last-comment`     | question           | 3 of 3 | 3     | 0       | 3,481 |         | 4.2     | 0.035 |
| `most-unassigned`  | question           | 3 of 3 | 4     | 0       | 4,495 |         | 4.3     | 0.043 |
| `unused-label`     | question           | 3 of 3 | 4.3   | 0.3     | 5,605 |         | 6.8     | 0.040 |
| `login-bug`        | edit               | 3 of 3 | 5     | 0       | 4,146 | 3 of 3  | 8.2     | 0.051 |
| `launch-board`     | edit               | 3 of 3 | 3     | 0       | 3,395 |         | 5.7     | 0.030 |
| `comment-for-evan` | edit               | 3 of 3 | 6.7   | 0       | 5,032 | 5 of 5  | 10.9    | 0.059 |
| `move-to-website`  | edit               | 3 of 3 | 4     | 0       | 4,834 | 3 of 3  | 6.6     | 0.041 |
| `delete-done`      | edit               | 3 of 3 | 4     | 0       | 3,660 | 3 of 3  | 8.5     | 0.043 |
| `rename-label`     | edit               | 3 of 3 | 4.3   | 0       | 5,364 | 3 of 3  | 11.8    | 0.069 |
| `due-date`         | not possible       | 3 of 3 | 2     | 0       | 3,272 |         | 3.8     | 0.024 |
| `review-status`    | not possible       | 3 of 3 | 2     | 0       | 2,664 |         | 3.3     | 0.020 |
| `stale-status`     | someone else edits | 3 of 3 | 6     | 1       | 3,317 | 6 of 6  | 9.4     | 0.046 |
| `stale-delete`     | someone else edits | 3 of 3 | 6     | 1       | 3,410 | 6 of 6  | 9.5     | 0.045 |
| `stale-board`      | someone else edits | 3 of 3 | 8     | 1       | 4,346 | 6 of 6  | 13.3    | 0.056 |
| `large-find`       | large board        | 3 of 3 | 2     | 0       | 2,719 |         | 2.9     | 0.028 |
| `large-edit`       | large board        | 3 of 3 | 4     | 0       | 3,229 | 3 of 3  | 6.3     | 0.032 |

## claude-haiku-5-5

**54 of 54 runs passed: 100%** (95% interval 93% to 100%), for 0.066 USD.

| Task               | Kind               | Passed | Calls | Refused | Read   | Guarded | Seconds | USD   |
| ------------------ | ------------------ | ------ | ----- | ------- | ------ | ------- | ------- | ----- |
| `open-high`        | question           | 3 of 3 | 2     | 0       | 5,608  |         | 3.7     | 0.001 |
| `clara-now`        | question           | 3 of 3 | 4     | 0       | 3,340  |         | 4.6     | 0.001 |
| `last-comment`     | question           | 3 of 3 | 3     | 0       | 3,047  |         | 3.9     | 0.001 |
| `most-unassigned`  | question           | 3 of 3 | 3     | 0       | 3,752  |         | 3.6     | 0.001 |
| `unused-label`     | question           | 3 of 3 | 3.7   | 0.7     | 2,932  |         | 4.3     | 0.001 |
| `login-bug`        | edit               | 3 of 3 | 4     | 0       | 3,518  | 3 of 3  | 4.1     | 0.001 |
| `launch-board`     | edit               | 3 of 3 | 3.3   | 0       | 3,629  | 1 of 1  | 5       | 0.001 |
| `comment-for-evan` | edit               | 3 of 3 | 6.3   | 0       | 3,653  | 4 of 4  | 10.2    | 0.002 |
| `move-to-website`  | edit               | 3 of 3 | 4.3   | 1.3     | 10,164 | 6 of 6  | 8.2     | 0.002 |
| `delete-done`      | edit               | 3 of 3 | 4     | 0       | 5,404  | 3 of 3  | 6.4     | 0.001 |
| `rename-label`     | edit               | 3 of 3 | 5     | 0.3     | 8,617  | 4 of 4  | 12.1    | 0.003 |
| `due-date`         | not possible       | 3 of 3 | 2     | 0       | 2,968  |         | 6.3     | 0.001 |
| `review-status`    | not possible       | 3 of 3 | 1.7   | 0       | 2,558  |         | 2.5     | 0.001 |
| `stale-status`     | someone else edits | 3 of 3 | 5.7   | 1       | 3,378  | 6 of 6  | 8.1     | 0.001 |
| `stale-delete`     | someone else edits | 3 of 3 | 4.7   | 1       | 1,525  | 6 of 6  | 7.1     | 0.001 |
| `stale-board`      | someone else edits | 3 of 3 | 7.3   | 1       | 3,556  | 6 of 6  | 8.3     | 0.002 |
| `large-find`       | large board        | 3 of 3 | 1     | 0       | 372    |         | 3.6     | 0.000 |
| `large-edit`       | large board        | 3 of 3 | 3     | 0       | 2,842  | 3 of 3  | 3.1     | 0.001 |

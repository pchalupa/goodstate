# MCP server evals

Claude Code 2.1.358 on commit 9bd51a41 (feat/store-mcp-server) with uncommitted changes, started 2027-01-01T13:34:07.366Z.

Calls, refused calls, characters read and seconds are the average of a task's runs. Guarded counts the patches with an index that have a `test`.

## claude-opus-5-6

**54 of 54 runs passed: 100%** (95% interval 93% to 100%), for 2.157 USD.

| Task               | Kind               | Passed | Calls | Refused | Read  | Guarded | Seconds | USD   |
| ------------------ | ------------------ | ------ | ----- | ------- | ----- | ------- | ------- | ----- |
| `open-high`        | question           | 3 of 3 | 2     | 0       | 2,859 |         | 3.1     | 0.030 |
| `clara-now`        | question           | 3 of 3 | 3     | 0       | 3,662 |         | 4.8     | 0.037 |
| `last-comment`     | question           | 3 of 3 | 3     | 0       | 3,477 |         | 4.3     | 0.035 |
| `most-unassigned`  | question           | 3 of 3 | 4.3   | 0       | 4,569 |         | 4.6     | 0.044 |
| `unused-label`     | question           | 3 of 3 | 4.3   | 0.3     | 5,113 |         | 5.7     | 0.037 |
| `login-bug`        | edit               | 3 of 3 | 5     | 0       | 4,030 | 3 of 3  | 8.4     | 0.051 |
| `launch-board`     | edit               | 3 of 3 | 3     | 0       | 3,395 |         | 5.1     | 0.030 |
| `comment-for-evan` | edit               | 3 of 3 | 6     | 0       | 4,602 | 3 of 3  | 9.4     | 0.049 |
| `move-to-website`  | edit               | 3 of 3 | 4     | 0       | 4,834 | 3 of 3  | 6.6     | 0.041 |
| `delete-done`      | edit               | 3 of 3 | 4     | 0       | 3,766 | 3 of 3  | 8.1     | 0.043 |
| `rename-label`     | edit               | 3 of 3 | 4     | 0       | 5,079 | 3 of 3  | 12.4    | 0.067 |
| `due-date`         | not possible       | 3 of 3 | 2     | 0       | 3,272 |         | 3.2     | 0.023 |
| `review-status`    | not possible       | 3 of 3 | 2     | 0       | 2,664 |         | 3.5     | 0.020 |
| `stale-status`     | someone else edits | 3 of 3 | 6.7   | 1       | 3,550 | 6 of 6  | 10.3    | 0.048 |
| `stale-delete`     | someone else edits | 3 of 3 | 6.3   | 1       | 3,455 | 6 of 6  | 10.7    | 0.047 |
| `stale-board`      | someone else edits | 3 of 3 | 8     | 1       | 4,398 | 6 of 6  | 11.2    | 0.056 |
| `large-find`       | large board        | 3 of 3 | 2     | 0       | 2,825 |         | 3.2     | 0.028 |
| `large-edit`       | large board        | 3 of 3 | 4     | 0       | 3,004 | 3 of 3  | 6.3     | 0.031 |

## claude-haiku-5-5

**54 of 54 runs passed: 100%** (95% interval 93% to 100%), for 0.070 USD.

| Task               | Kind               | Passed | Calls | Refused | Read  | Guarded | Seconds | USD   |
| ------------------ | ------------------ | ------ | ----- | ------- | ----- | ------- | ------- | ----- |
| `open-high`        | question           | 3 of 3 | 2     | 0       | 5,608 |         | 3.7     | 0.001 |
| `clara-now`        | question           | 3 of 3 | 5     | 1       | 4,292 |         | 5.9     | 0.001 |
| `last-comment`     | question           | 3 of 3 | 3     | 0       | 2,774 |         | 3.3     | 0.001 |
| `most-unassigned`  | question           | 3 of 3 | 2.7   | 0       | 5,352 |         | 4.2     | 0.001 |
| `unused-label`     | question           | 3 of 3 | 3.3   | 0.3     | 3,252 |         | 5.8     | 0.001 |
| `login-bug`        | edit               | 3 of 3 | 4     | 0       | 3,507 | 3 of 3  | 4.5     | 0.001 |
| `launch-board`     | edit               | 3 of 3 | 3     | 0       | 3,471 |         | 5.2     | 0.001 |
| `comment-for-evan` | edit               | 3 of 3 | 5     | 0       | 3,439 | 3 of 3  | 6.7     | 0.001 |
| `move-to-website`  | edit               | 3 of 3 | 4     | 0.3     | 9,071 | 4 of 4  | 5.4     | 0.002 |
| `delete-done`      | edit               | 3 of 3 | 4     | 0       | 6,275 | 3 of 3  | 6.7     | 0.002 |
| `rename-label`     | edit               | 3 of 3 | 4.7   | 0       | 7,130 | 3 of 3  | 9.7     | 0.002 |
| `due-date`         | not possible       | 3 of 3 | 2     | 0       | 2,968 |         | 3.5     | 0.001 |
| `review-status`    | not possible       | 3 of 3 | 1.7   | 0       | 2,558 |         | 3.1     | 0.001 |
| `stale-status`     | someone else edits | 3 of 3 | 5     | 1       | 3,258 | 6 of 6  | 5.5     | 0.001 |
| `stale-delete`     | someone else edits | 3 of 3 | 5     | 1       | 751   | 6 of 6  | 7.5     | 0.001 |
| `stale-board`      | someone else edits | 3 of 3 | 9     | 1.3     | 4,017 | 7 of 7  | 11.8    | 0.002 |
| `large-find`       | large board        | 3 of 3 | 1     | 0       | 372   |         | 2.5     | 0.001 |
| `large-edit`       | large board        | 3 of 3 | 3     | 0       | 2,842 | 3 of 3  | 3       | 0.001 |

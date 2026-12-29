---
"@goodstate/indexdb-connector": patch
---

An engine with an `IndexDbConnector` keeps saving after you call `reconnect()` while another tab upgrades the database. Before, the database could end up closed: the engine reported `"connected"`, but every save rejected with `IndexDbUninitializedError` until the next `reconnect()`. An extra connection could also stay open and block other tabs from upgrading or deleting the database.

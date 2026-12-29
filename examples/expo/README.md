# example-expo

Expo Go app that shows the boards from the sync server in one native SwiftUI list, built with [Expo UI](https://docs.expo.dev/versions/latest/sdk/ui/). Each ticket has a toggle that marks it done, so changes flow both ways. It uses `@goodstate/store`, `@goodstate/react`, `@goodstate/sync-engine` and `@goodstate/sse-connector`, and checks that they run on React Native.

React Native has no `EventSource`, `MessageEvent` or `crypto.randomUUID`, so [`src/polyfills.ts`](src/polyfills.ts) provides them before the store loads. `EventSource` wraps [`react-native-sse`](https://github.com/binaryminds/react-native-sse) in the WHATWG shape that `@goodstate/sse-connector` expects.

## Running

Start the [`example-server`](../server) sync server in one terminal and the Expo dev server in another, so Expo keeps its interactive prompt:

```sh
pnpm install
pnpm --filter example-server dev
pnpm --filter example-expo dev
```

Press `i` to open the app in the iOS simulator, or scan the QR code with Expo Go. Add boards and tickets from [`example-react`](../react).

## Configuration

| Variable                 | Default                      | Description             |
| ------------------------ | ---------------------------- | ----------------------- |
| `EXPO_PUBLIC_REMOTE_URL` | `http://localhost:3001/sync` | URL of the sync server. |

On a phone, `localhost` is the phone itself. Put your machine's LAN address in `examples/expo/.env.local`, which Git ignores, and restart the Expo dev server:

```sh
EXPO_PUBLIC_REMOTE_URL=http://192.168.1.10:3001/sync
```

Allow incoming connections for `node` if macOS asks. To sync with the deployed server instead, set `EXPO_PUBLIC_REMOTE_URL` to `https://example-server.goodstate.dev/sync`.

## Limits

- iOS only: the screen uses `@expo/ui/swift-ui`.
- Any stream error closes the connection, and the app retries after 5 seconds. A stream the server ends cleanly is reopened by `react-native-sse` after 5 seconds.
- The toggle sets a ticket to `done` or back to `todo`, so a ticket that was in `backlog` or `in-progress` returns as `todo`.

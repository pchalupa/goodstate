# example-expo

**iOS only.** View boards in Expo Go and mark tickets done from a native SwiftUI list.

## Run locally

From the repository root with Node.js 24+ and pnpm 12.31.0, start the [sync server](../server) and [React board](../react) in terminal 1.

```sh
pnpm install
pnpm --filter example-react --filter example-server --parallel run dev
```

At [localhost:3000](http://localhost:3000), sign up with a passkey and add a board and a ticket.

Choose where to run the app **before starting Expo**.

- **iOS Simulator** — use the default `http://localhost:3001/sync`.
- **iPhone** — connect to the same network as your computer. Set `EXPO_PUBLIC_REMOTE_URL` in `examples/expo/.env.local` to your computer's LAN address, for example `http://192.168.1.10:3001/sync`. Allow incoming connections for Node if macOS asks.

In terminal 2, start Expo from the repository root.

```sh
pnpm --filter example-expo dev
```

Press `i` for the simulator or scan the QR code with Expo Go on your iPhone. Toggle a ticket and check its status on the React board.

## Limits

- The [SwiftUI toggle](src/app.tsx) sets the status to `done` or `todo`. Turning it off always returns the ticket to `todo`, even if it started in `backlog` or `in-progress`.
- [Polyfills](src/polyfills/index.ts) supply `EventSource`, `MessageEvent` and `crypto.randomUUID` before the store loads. The [stream adapter](src/polyfills/event-source.ts) wraps `react-native-sse`.
- After a stream error, the app retries in five seconds. After a clean close, `react-native-sse` reopens the stream in five seconds.

To use the deployed server, set `EXPO_PUBLIC_REMOTE_URL` to `https://example-server.goodstate.dev/sync`. Restart Expo after changing the URL.

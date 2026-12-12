# ScribbleOS SDK

Runtime bridge for building [ScribbleOS](https://scribbleos.org) `.sapp` web apps:
ScribbleWorkspace sign-in, Scribble Drive, and native notifications.

```bash
npm install github:cognicio/scribbleos-sdk
```

```ts
import { getScribbleOS, isRunningInScribbleOS } from '@scribbleos/sdk';

// Inside ScribbleOS this is the real bridge; in a normal browser it falls back
// to a mock so you can develop anywhere.
const os = getScribbleOS({ allowMockFallback: !isRunningInScribbleOS() });
const user = await os.auth.getCurrentUser();
```

`createMockBridge()` gives you a configurable mock for tests.

Scaffold and emulate an app with the CLI: `npx github:cognicio/scribbleos-cli init my-app`.

> This repository is published automatically from the ScribbleOS monorepo; please don't open pull requests here.

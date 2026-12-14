# Claude Code Context for Remix Local

> **Purpose**: Context for Claude Code (AI assistant). Read this at the start of conversations to understand the codebase structure, conventions and common patterns.

## Project Identity

**Remix Local** is a decluttered, self-contained version of the Remix IDE for Solidity (web and desktop). It is based on https://github.com/remix-project-org/remix-project, where `master` comes from.

- **Architecture**: Nx monorepo, Yarn 1
- **Tech Stack**: React 18, TypeScript, Nx 15.7.1, Webpack 5 + Babel, Node 20+, Electron for the desktop app

## The Rule: No Internet

This is the reason the project exists. At runtime nothing may leave this computer or its private network:

- No telemetry, AI, accounts, cloud storage, plugin store, downloads or uploads. Don't add them back, not even as an option.
- Ethereum nodes only on loopback or private addresses (10.x, 172.16-31.x, 192.168.x). Forking only from such a node.
- Hostnames other than `localhost` are rejected on purpose, resolving them would already leak a DNS query.
- Compilers, Solidity packages, fonts, icons and type definitions are bundled.

Every new connection to a user given URL goes through `assertLocalUrl` from `libs/remix-lib/src/network-policy.ts`. These layers enforce the rule, keep them in step:

| Layer | Where |
| --- | --- |
| Address rules | `libs/remix-lib/src/network-policy.ts` |
| Content Security Policy | `apps/remix-ide/src/index.html`, widened for LAN nodes by `scripts/serve-local.js` |
| Browser features the CSP does not cover | `apps/remix-ide/src/assets/js/network-guard.js` |
| User scripts in a sandboxed frame | `apps/script-runner`, `apps/remix-ide/src/app/plugins/script-runner-bridge.ts` |
| Electron requests, sockets, DNS, navigation | `apps/remixdesktop/src/lib/` (`networkPolicy`, `networkLock`, `nodeNetworkGuard`, `offlineEnv`) |

`tests/network.spec.ts`, `tests/lan.spec.ts` and `tests/desktop.spec.ts` check the layers. Every browser test also fails if the page contacts anything but itself.

## Structure

```
apps/
├── remix-ide/        # Web IDE (default project), also the UI of the desktop app
├── remixdesktop/     # Electron app, own package.json and yarn.lock
├── script-runner/    # Runs the scripts of the user, compiles TypeScript
├── solhint/          # Linter plugin
├── doc-gen/          # Contract documentation
└── doc-viewer/
libs/                 # See libs/README.md
scripts/              # fetch-vendor, serve-local, test, typecheck
tests/                # Playwright tests of web and desktop
vendor/               # Compilers and Solidity packages, only the manifests are in git
```

Important places:

- **Compilers**: `apps/remix-ide/src/app/plugins/compiler-loader.ts` loads them from the build, `vendor/solc/manifest.json` pins them
- **Imports**: `libs/remix-core-plugin/src/lib/compiler-content-imports.ts` resolves them from the workspace and `vendor/contracts`
- **Forks**: `ForkedBlockState` and `ForkStateManager` in `libs/remix-simulator/src/vm-context.ts`
- **Environments**: `libs/remix-ui/run-tab-environment/`
- **Code colors**: themes in `libs/remix-ui/editor/src/lib/code-colors.ts`, Solidity grammar in `syntaxes/solidity.ts` next to it
- **Plugins of the IDE**: registered in `apps/remix-ide/src/app.ts`

## Commands

```bash
yarn                       # npm packages, once
yarn vendor:fetch          # compilers and Solidity packages, once. The only script that downloads
yarn vendor:fetch --check  # verifies them without network

yarn build:production      # into dist/apps/remix-ide
yarn start                 # serves that build, [--port 8080] [--nodes local-nodes.json]
yarn serve                 # development server on http://127.0.0.1:8080, serve:hot with hot reload

yarn build:desktop         # web build for the desktop app, also replaces dist/apps/remix-ide
cd apps/remixdesktop && yarn start:production
yarn package:desktop       # both builds and the package, on Linux an AppImage in apps/remixdesktop/release

yarn typecheck             # the build does not check types, run this after every change
yarn test [library ...]    # unit tests from source
yarn test:e2e              # Playwright on the production build, CHROMIUM_PATH=... for another Chromium
yarn test:e2e solidity     # one file. "desktop" needs a display and both desktop builds
```

Every push to `local-only` builds, tests and releases the AppImage, see `.github/workflows/appimage.yml`. New tests of the desktop app run there too, against the AppImage.

## Conventions

- `@remix-project/<library>` and `@remix-ui/<component>` imports across libraries, not relative paths
- TypeScript for new code, JavaScript Standard Style, changes focused and minimal
- React components with hooks and Bootstrap 5 classes, in `libs/remix-ui/<component>/src/lib/`
- Plugins talk through `@remixproject/engine`: `this.call(plugin, method)`, `this.on(plugin, event)`. Types are in `libs/remix-api`
- Sizes of text in `rem`, at least `0.75rem`, never in `px`. The root size is the "Text size" setting (default 125%). Use `scaleTextSize` where pixels are needed
- Texts: react-intl `FormattedMessage` with an `id`. The locale files in `apps/remix-ide/src/app/tabs/locales/` are edited directly, `en` is the fallback
- Unit tests in `test/` of the library, browser tests in `tests/` with the helpers of `tests/ide.ts`

## Known Issues & Quirks

1. **Memory**: builds need up to 8 GB of heap, the scripts in `package.json` set it.
2. **Nx cache**: use `--skip-nx-cache` if a build looks outdated. There is no Nx Cloud.
3. **CSS class names** are partly put together at runtime. Search for parts of the name before removing a rule.
4. **Desktop plugins** (`apps/remixdesktop/src/plugins`) have one client per window. It is dropped when the page reloads or the window closes, see `src/engine.ts`. Release watchers and processes in `closeClient`.
5. **Desktop and LAN nodes**: a node has to accept the origin `app://remix-local`.
6. **AppImage**: it adds itself to the application menu (`src/lib/menuEntry.ts`). Start other programs with `systemEnv()` or `offlineEnv()`, else they inherit its library paths.
7. **Testing in an Electron based browser** (for example the integrated browser of VS Code): the user agent contains `Electron/x.y.z`, so the IDE starts as desktop app and does not load. Strip that token in an init script before loading the page.

---

Keep this file focused on what Claude needs to know, not general development docs.

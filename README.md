# Remix Local

A self-contained version of the [Remix IDE](https://github.com/remix-project-org/remix-project) for Solidity. It runs in the browser or as a desktop app and never talks to the internet:

- No telemetry, no accounts, no cloud storage, no AI, no plugin store, no up- or downloads
- Solidity compilers and common Solidity packages are bundled
- It only connects to Ethereum nodes on this computer or in the private network
- Blocks are only forked from local archive nodes

What is in it: editor, Solidity compiler, deploy and run, transaction debugger, unit tests, static analysis (with Solhint and Slither), contract templates and the OpenZeppelin wizard, UML, documentation and flattener, TypeScript and JavaScript scripts, local git, and remixd for folders on disk.

## Build and run

Needs Node.js 20 or newer and Yarn 1. Steps 1 and 2 use the internet, everything after them works offline.

1. `yarn` installs the npm packages.
2. `yarn vendor:fetch` downloads the compilers and Solidity packages (about 600 MB) into `vendor/` and checks them against the checksums in the repository.
3. `yarn build:production` builds the IDE into `dist/apps/remix-ide`. It stops if a vendored file is missing or has been changed.
4. `yarn start` serves it on http://127.0.0.1:8080. Use `--port` for another port.

`yarn package:desktop` builds the desktop app, on Linux an AppImage that adds itself to the application menu. See [apps/remixdesktop/README.md](apps/remixdesktop/README.md), which also needs `yarn` once in its directory.

## Nodes and forks

Allowed are `localhost`, `127.0.0.1`, `::1` and the private ranges 10.x, 172.16-31.x and 192.168.x. Everything else is rejected, including any hostname other than `localhost`, because a name would have to be looked up first.

**Web version, node in the LAN:** a browser policy cannot express address ranges, so list these nodes in a file called `local-nodes.json` in this directory and restart `yarn start`. See [local-nodes.example.json](local-nodes.example.json). The desktop app does not need this file.

**Fork a block:** open *Deploy & run transactions*, choose *VM Fork* as the environment, and enter the URL of the node and a block number. The node has to keep the state of that block, so older blocks need an archive node.

The node has to accept requests from the IDE, for example:

```
geth --http --http.corsdomain="http://127.0.0.1:8080"
```

## What is bundled

| | |
| --- | --- |
| Compilers | Every release since 0.8.0, and the last ones of 0.4, 0.5, 0.6 and 0.7 |
| Solidity packages | OpenZeppelin (also upgradeable), Uniswap v2 and v3, Solmate, Solady, Chainlink, base64-sol, hardhat/console.sol. Versions are in [vendor/contracts/manifest.json](vendor/contracts/manifest.json) |

Imports are resolved from the workspace and from these packages. A version can be part of the import, as in `@openzeppelin/contracts@4.9.6/...`. Anything else has to be copied into the workspace.

To add new compiler releases, run `yarn vendor:fetch --update` and build again.

## How the network is locked

1. The code that reached out is gone.
2. Connections to nodes are checked in [libs/remix-lib/src/network-policy.ts](libs/remix-lib/src/network-policy.ts).
3. The page has a Content Security Policy, so the browser blocks everything but the IDE itself and loopback. `scripts/serve-local.js` adds the nodes of `local-nodes.json`.
4. [network-guard.js](apps/remix-ide/src/assets/js/network-guard.js) closes what such a policy does not cover.
5. Scripts run in a sandboxed frame without access to the IDE.
6. The desktop app also filters every request, socket and name lookup of the Electron process.

Commands typed into the terminal of the desktop app are not restricted, it is a normal shell.

## Folders on disk

The desktop app opens folders directly. For the web version run `yarn remixd -s <folder>` and choose *Connect to Localhost* in the workspace menu at the top. Hardhat, Foundry, Truffle and Slither are used if they are installed, they are never downloaded.

## Development

| Command | |
| --- | --- |
| `yarn serve` | Development server on http://127.0.0.1:8080, `yarn serve:hot` with hot reload |
| `yarn typecheck` | Type check of all projects, the build does not do it |
| `yarn test [library ...]` | Unit tests |
| `yarn test:e2e` | Browser tests of the production build. Needs `npx playwright install chromium` once, or a Chromium given in `CHROMIUM_PATH`. The tests of the desktop app run along if it is built and there is a display |
| `yarn build:libs` | Builds the libraries on their own, the IDE does not need it |

## License

MIT, see [LICENSE](LICENSE). Based on the Remix Project by the Remix Team.

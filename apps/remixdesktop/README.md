# Remix Local for the desktop

An Electron app around the web IDE in `apps/remix-ide`. It works offline and reaches nothing but loopback and private LAN addresses.

## Build and run

All commands need the dependencies of the main repository and of this directory (`yarn` in both places). Building uses the internet, the finished app does not: `yarn` fetches the npm packages and the Electron and ripgrep binaries, and electron-builder loads its packaging tools the first time it runs.

```
yarn package:desktop          # in the repository root: builds everything and packages it into apps/remixdesktop/release/
```

Or step by step:

```
yarn build:desktop            # in the repository root: builds the web IDE into apps/remixdesktop/build/remix-ide
cd apps/remixdesktop
yarn start:production         # runs the app with that web build
yarn package                  # packages it for the current system into release/
```

`yarn package --dir` skips the installer, `--linux`, `--mac` and `--win` select a system. Nothing is signed, notarised or published.

## Linux

`release/remix-local-<version>-x86_64.AppImage` is one file that contains everything. Move it to where it should stay and start it once, it then adds itself to the application menu (`src/lib/menuEntry.ts`):

- After moving the file or getting a new version, start it once from its new place and the entry follows.
- The entry disappears when the file is deleted. What is left are `applications/remix-local-appimage.desktop` and `icons/hicolor/512x512/apps/remix-local.png` in `~/.local/share`.

It needs `fusermount3`, which desktop distributions have installed (package `fuse3`), but not the old libfuse2. Without it, `--appimage-extract-and-run` works. The sandbox of Chromium needs user namespaces. On systems that forbid them, such as Ubuntu since 24.04, the launcher of the AppImage starts the app without this sandbox.

`yarn package --linux deb` creates a Debian package. On Fedora this needs `libxcrypt-compat`.

### Releases

`.github/workflows/appimage.yml` does this on GitHub for every push to `local-only`: it checks the types, runs the unit tests, builds the AppImage, runs the desktop tests with it and publishes it as a release. The last number of the version counts the pushes, 1.4.0 in `package.json` becomes 1.4.1, 1.4.2 and so on. Raise the first two numbers by hand.

`local-only` has to be the default branch of the repository. GitHub does not let a workflow create a release from a branch whose workflows differ from the default branch.

## Development

For development run `yarn serve` in the repository root and `yarn start:dev` here. The window then shows `http://localhost:8080` and reloads with the web IDE. Changes to the Electron code need a restart. In this mode the page keeps the CSP of the web build, so only loopback nodes work.

`yarn typecheck` checks the types, `yarn test` runs the unit tests with the test runner of Node. `yarn test:e2e desktop` in the repository root starts the app and needs a display. With `DESKTOP_APP` set to the AppImage, or to the executable in `release/linux-unpacked`, it tests the packaged app.

If native modules fail to build during `yarn`:
- Windows: install Visual Studio Tools with Desktop Development C++ enabled in the Workloads
- MacOS: install Xcode or Xcode Command Line Tools. Also make sure the compilers (clang++ | g++) target the right sdk includes, ```export SDKROOT="xcrun --show-sdk-path"```
- Linux: install a C++ compiler, make and Python

Settings, storage and logs are in the user data directory of "Remix Local" (`~/.config/Remix Local` on Linux), separate from an installed Remix Desktop.

## Network lock

| Where | What |
| --- | --- |
| `src/lib/networkPolicy.ts` | Decides which requests, navigations and permissions are allowed. Uses the address rules of `libs/remix-lib/src/network-policy.ts`. No Electron code, covered by `test/networkPolicy.test.ts`. |
| `src/lib/networkLock.ts` | Applies the decisions to every session and window: request filter, navigation, new windows, permissions, host resolver, proxy, WebRTC. |
| `src/lib/nodeNetworkGuard.ts` | Limits the TCP sockets of the main process, and of Hardhat, to the same addresses. |
| `src/lib/offlineEnv.ts` | Environment for git, forge, hardhat, slither and solc-select that makes their downloads fail. Other programs get the one of `systemEnv.ts`, without the library paths of the AppImage. |
| `src/lib/appProtocol.ts` | Serves the web build as `app://remix-local/` and nothing outside of it. |

Hostnames other than `localhost` are not resolved, a node in the LAN has to be entered with its IP address. It also has to accept the origin of the app, for example `geth --http --http.corsdomain="app://remix-local"`.

The terminal is a normal shell. Commands typed there are not restricted.

## Local tools

Slither, Foundry and Hardhat are used if they are installed. The app never installs them, and it does not download solc versions or packages for them. If something is missing, the terminal panel of the IDE says so.

## Electron plugins

Electron has its own Plugin Engine, which holds plugins, these plugins have plugin clients attached to them. Each of those clients is created when a window connects and activates a plugin. Follow these steps to add one.

1. Create a plugin file in `src/plugins` with a base profile, a client profile, a base plugin and a plugin client. The methods in the client profile are exposed to the Remix plugin system.

```
import { Profile } from '@remixproject/plugin-utils'
import { ElectronBasePlugin, ElectronBasePluginClient } from '@remixproject/plugin-electron'

const profile: Profile = {
  displayName: 'example',
  name: 'example',
  description: 'Example',
}

const clientProfile: Profile = {
  name: 'example',
  displayName: 'example',
  description: 'Example',
  methods: ['doSomething'],
}

export class ExamplePlugin extends ElectronBasePlugin {
  clients: ExamplePluginClient[] = []
  constructor() {
    super(profile, clientProfile, ExamplePluginClient)
    this.methods = [...super.methods]
  }
}

class ExamplePluginClient extends ElectronBasePluginClient {
  workingDir: string = ''

  constructor(webContentsId: number, profile: Profile) {
    super(webContentsId, profile)
    this.onload(async () => {
      this.on('fs' as any, 'workingDirChanged', async (path: string) => {
        this.workingDir = path
      })
      this.workingDir = await this.call('fs' as any, 'getWorkingDir')
    })
  }

  async doSomething() {}
}
```

The client is the specific instance which is connected to one window, window specific code belongs there. The base plugin is just holding all the clients. Tracking `workingDir` is only necessary if the plugin needs to know which folder the user is working in.

2. Methods that are called by menu items go on the base plugin, which finds the client by its `webContentsId`. See `openTemplate` in `src/plugins/templates.ts` and `src/menus/commands.ts`.

3. Register the plugin in `src/engine.ts`. Activation is done when the clients connect to the engine. The client is dropped when its page reloads or its window closes; override `closeClient` if it holds watchers or processes.

4. Add its name to `src/lib/pluginNames.ts`, otherwise the preload script does not expose it to the page.

5. Create the counterpart in `apps/remix-ide/src/app/plugins/electron` and register and activate it in `apps/remix-ide/src/app.ts`. It is only a passthrough, the methods are loaded from the Electron side.

```
import { ElectronPlugin } from '@remixproject/engine-electron'

export class examplePlugin extends ElectronPlugin {
  constructor() {
    super({
      displayName: 'example',
      name: 'example',
      description: 'Example',
    })
    this.methods = []
  }
}
```

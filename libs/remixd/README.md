# Remixd

Gives the web version of the IDE access to a folder on this computer, through a websocket on loopback. The desktop app does not need it.

## Use

1. `yarn remixd -s ./shared_project` in the root of the repository shares a folder. Without `-s` it is the current directory.
2. Choose *Connect to Localhost* in the workspace menu of the IDE.

```
Options:
  -v, --version               output the version number
  -u, --remix-ide  <url>      URL of the IDE allowed to connect (Default: any IDE on localhost)
  -s, --shared-folder <path>  Folder to share with Remix Web3 (Default: CWD)
  -r, --read-only             Treat shared folder as read-only (experimental)
  -h, --help                  output usage information
```

Only an IDE on `localhost` or `127.0.0.1` can connect. Symbolic links are not followed, and no copy of the folder is kept in the browser.

While it runs, any program on this computer that can connect to these ports can read and write the shared folder.

## Local tools

Slither, Hardhat, Foundry and Truffle are used if they are installed and the folder is a project of that kind. Remixd never installs them and never downloads compilers for them.

## Ports

All of them listen on `127.0.0.1` only.

| Port | Service |
| --- | --- |
| 65520 | Shared folder |
| 65522 | Hardhat |
| 65523 | Slither |
| 65524 | Truffle |
| 65525 | Foundry |

# Libraries

The parts the IDE is made of. They are used from source through the path aliases in `tsconfig.base.json` and tested with `yarn test <library>`.

+ [`remix-analyzer`](remix-analyzer/README.md): Static analysis of Solidity contracts for vulnerabilities and bad practices
+ `remix-api`: Types of the plugin calls and events
+ [`remix-astwalker`](remix-astwalker/README.md): Walks the Solidity AST (Abstract Syntax Tree)
+ [`remix-core-plugin`](remix-core-plugin/README.md): Plugins without UI: import resolution, compiler artefacts and metadata, library linking, proxies
+ [`remix-debug`](remix-debug/README.md): Debugger for transactions, steps through the trace and shows the state at every step
+ `remix-git`: Local git, based on isomorphic-git
+ [`remix-lib`](remix-lib/README.md): Shared code, including the rules for allowed network addresses in `src/network-policy.ts`
+ [`remix-simulator`](remix-simulator/README.md): The VM of the IDE behind an Ethereum RPC interface, and the fork of a local archive node in `src/vm-context.ts`
+ [`remix-solidity`](remix-solidity/README.md): Loads a bundled Solidity compiler and runs it
+ [`remix-tests`](remix-tests/README.md): Unit tests for Solidity contracts
+ [`remix-ui`](remix-ui/README.md): React components of the IDE
+ [`remix-ws-templates`](remix-ws-templates/README.md): Workspace templates
+ [`remixd`](remixd/README.md): Gives the web version access to a folder on disk

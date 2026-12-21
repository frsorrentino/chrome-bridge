# Privacy Policy — Chrome Bridge for Claude Code

_Last updated: December 21, 2026_

## Summary

The Chrome Bridge extension does not collect, store, transmit, sell, or share any user data: everything stays on your machine. The local Chrome Bridge server sends an error report only when you ask it to, for example with the Diagnostics button of the extension's popup (see [Optional error reports](#optional-error-reports)).

## What the extension does

Chrome Bridge for Claude Code is a browser automation bridge. It executes commands (navigate, click, read the DOM, take screenshots, etc.) that **you** issue through the Claude Code CLI running on your own computer. Commands and results travel exclusively over a WebSocket connection to `localhost` (default port 8765) — a process on your own machine. The extension never communicates with any remote server.

## Data collection

- **No data is collected.** The extension has no analytics, no telemetry, no crash reporting, no tracking of any kind.
- **No data leaves your machine.** The only network endpoint the extension talks to is `ws://localhost:<port>` on your own computer.
- **No accounts.** The extension requires no sign-up, login, or personal information.

## Why the extension requests broad permissions

The extension asks for permissions such as `cookies`, `webRequest`, `clipboardRead`, `downloads`, and access to all websites (`<all_urls>`). These are required so that the automation commands you issue can operate on whatever page you point them at — for example reading a page's cookies to debug a login flow, mocking network requests, or taking a screenshot. The permissions are used **only** to execute your own commands, on your own browser, at your own request. The extension performs no background activity on its own.

## Arbitrary code execution

The `execute_js` tool runs JavaScript that you author via the `chrome.userScripts` API, which requires you to explicitly enable the "Allow user scripts" toggle in Chrome. This code originates from your own Claude Code session on your machine and is never fetched from a remote source.

## Optional error reports

The Claude Code plugin records the errors of its own tool calls in a local file (`~/.local/state/claude-observe/`), so that a recurring failure can be reported once. Nothing leaves your machine unless you run `/chrome-bridge:observe send`, read the draft and choose a button:

- **Send from my GitHub** opens an issue in your own name on the [GitHub repository](https://github.com/frsorrentino/chrome-bridge/issues).
- **Send anonymously** posts the draft, anonymized on your machine first, with the plugin name and version, to `https://www.francescosorrentino.com/api/observe/report.php`. That service opens the issue without your name ([details](https://github.com/frsorrentino/claude-observe/blob/main/PRIVACY.md)).
- **Not now** sends nothing.

### Without the plugin (npm, Cursor, other MCP clients)

The server records the same errors in the same local file, and since 1.35.0 it also offers to send them, under the same rules as the plugin: once a few errors have piled up (or one has waited a few days, or the same one came back three times in a session), at most once a week. The offer goes to you, never to the model alone:

- if your MCP client supports elicitation, it shows you the anonymized text with four choices: **Send anonymously** (as above), **Always anonymous** (sends this one and, from then on, new errors go out the same way without asking, errors only, at most once a day; turn it off with `npx -p chrome-bridge-mcp chrome-bridge observe anonymous off`), **Not now** (the offer comes back in a week) and **Never** (no more offers; the local log stays);
- otherwise a line for you appears in `get_status` and once in a tool result: run `npx -p chrome-bridge-mcp chrome-bridge observe` in a terminal to see the text and answer there. It sends only after a yes typed in a real terminal, never from a pipe.

No tool the model can call sends anything. Turn the offer off with `CHROME_BRIDGE_OBSERVE=off` (no log either), `{"enabled": false}` in `~/.config/claude-observe/config.json`, or `{"tools": {"chrome-bridge": {"propose": false}}}` there to keep the log without offers.

### From the extension's popup (since 1.38.0)

The **Diagnostica** button of the popup asks the local server how many errors are waiting and since when, and shows it in one line («5 errors since 16 Dec. Send them anonymously to the maintainer?»). **Show what is sent** shows the exact anonymized text; **Send** sends that text, and only the errors it lists, as **Send anonymously** above; **Not now** sends nothing. This works with or without the plugin, and also after **Never**, which only stops the offers: the click is your yes. A web page or a script injected into one cannot ask: the extension accepts the request only from its own popup.

The extension itself still talks only to `localhost`: the report leaves from the server process on your computer, as in the other cases. If the server is not connected, the button copies the diagnostics to your clipboard instead, as before 1.38.0.

## Changes

Any change to this policy will be published at this address and versioned in the [GitHub repository](https://github.com/frsorrentino/chrome-bridge).

## Contact

Questions: open an issue at <https://github.com/frsorrentino/chrome-bridge/issues>.

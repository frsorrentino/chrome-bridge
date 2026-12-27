# Chrome Web Store listing — Chrome Bridge for Claude Code

## Name

Chrome Bridge for Claude Code – AI browser automation

It is the manifest `name`: it changes only with a release that uploads a new package (approved by Franz on 19/12/2026, task chrome-bridge-store-scheda-19-12, choice N1).

## Summary (max 132 chars)

The manifest `description`, so it too reaches the Store only with a new package:

Claude Code drives a tab of your own logged-in Chrome, then hands it back. AI browser automation over local MCP; 69 web-dev tools.

## Category

Developer Tools

## Language

English

## Single purpose statement

This extension has a single purpose: it lets the user's own Claude Code CLI (running locally on their machine) inspect and drive the user's browser for web development and testing. It executes only commands the user issues, received exclusively over a WebSocket connection to localhost, and performs no autonomous background activity.

## Detailed description

Pasted by hand in the Developer Console (the API does not cover listing texts), with the store icon `docs/store/proposta-2026-12-19/icon-b-prompt-128.png`.

Chrome Bridge for Claude Code connects Claude Code, Anthropic's coding agent in your terminal, to the Chrome you already use: your tabs, signed in. Claude Code borrows a tab, works in it and hands it back. When a step needs you (a login, a 2FA code, a CAPTCHA, a choice), a banner in the page asks you, and the agent continues after you. It never types your credentials.

AI browser automation without a second browser: no headless instance, no debugging port, no cloud relay. The open-source chrome-bridge MCP server on your machine talks to this extension over a local WebSocket (localhost:8765).

Built to spend few tokens: the agent acts on compact element references instead of screenshots, tables are filtered and paginated before they reach the model, and every output is capped.

69 web-development tools:
• Debugging: console logs with stack traces mapped to your source files when the page logs them, which CSS rule sets each style, JS execution, dev-server error overlays, background page watch
• Network: monitor requests, mock, block or redirect them, record and replay API responses with forced errors, HAR export, HTTP requests with your cookies
• Screenshots: viewport, element with zoom, full page, visual regression against a baseline, a design mockup or another URL; captures run in the background without stealing focus
• Audits: accessibility, keyboard navigation, SEO, security headers, broken links, web vitals, unused CSS, CDN cache, cookie consent, tracking pixels
• DOM: selectors that pierce shadow DOM, pages as markdown, interactive elements with refs, forms as filled
• Input: click, type, keys, form filling, drag and drop, file upload; hand the tab back to you when a step needs you
• Tabs and windows: open, navigate, move, tile and lay out windows
• Emulation: media, geolocation, viewport, zoom

Windows, macOS, Linux and ChromeOS (Crostini), any desktop Chrome 135 or newer.

SETUP
This extension is the browser half of the open-source chrome-bridge MCP server. Install the server for Claude Code from https://github.com/frsorrentino/chrome-bridge (npm package chrome-bridge-mcp). The execute_js tool also needs the "Allow user scripts" toggle on the extension's details page (chrome://extensions).

Several extensions share the "Chrome Bridge" name. This one is published by Francesco Sorrentino, and its source is github.com/frsorrentino/chrome-bridge.

PRIVACY
The extension talks only to localhost: no remote server, no analytics, no data collection. An error report leaves your computer only if you choose to send it. Privacy policy: https://frsorrentino.github.io/chrome-bridge/privacy

Chrome Bridge for Claude Code is an independent project, not affiliated with or endorsed by Anthropic or Google. Claude and Claude Code are trademarks of Anthropic.

## URLs for the form

- Homepage: https://frsorrentino.github.io/chrome-bridge/ (github.com va in timeout dal validatore CWS)
- Support: https://frsorrentino.github.io/chrome-bridge/support
- Privacy policy: https://frsorrentino.github.io/chrome-bridge/privacy

## Data usage disclosures (Privacy tab of the CWS form)

- "Does your extension collect or use any of the following user data?" → check NOTHING (no data collected).
- Certify: data is not sold, not used for unrelated purposes, not used for creditworthiness.

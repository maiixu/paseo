# Personal fork upgrade to v0.22.3

The starting point was fork commit `302db940d`. The upstream tag peels to
`065d94f59e1d684b2290a5cd95860081164ada4e`. The v0.19.2 fork inventory contains
225 paths. The historical merge base predates that release, so the resolution
uses v0.19.2 as the content comparison base while retaining the original merge
parents. That keeps inherited release-branch differences out of the fork patch.

## Fork behavior

| Area                   | Resolution                                                                                                                                                                                                                                                                                                                                                                                                |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Schedules              | Preserved the `scheduleEnd` capability, end RPC and CLI command, heartbeat compatibility, history retention, and separate Active, Paused, and Ended filters.                                                                                                                                                                                                                                              |
| Account usage          | Preserved Codex account routing, quota-fetcher and usage summary, stale/error handling, resource decision receipts, runtime and sender context, plugin gating, and both usage refresh paths. Source-scoped queries use upstream's per-source discovery and session identity checks.                                                                                                                       |
| Antigravity            | Preserved the `t3-code` ACP client identity for legacy third-party model discovery, direct-ACP instruction injection, the `agy acp` skip, legacy handles, and background task reconciliation. Upstream's load replay boundary (#10868), subagent observers (#11990), todo replacement (#11981), and nested child capabilities (#14026) remain in use. The two observers reconcile distinct kinds of work. |
| Custom Web             | Preserved Project grouping and legacy preference migration, pinned placement and shortcut order, cross-tab settings sync, conversation titles and favicon status, context HUD and allowance tooltip, background work, error history, and all three host/profile build variables. Project launch preference is applied in the new sidebar headers.                                                         |
| Web math               | Upstream #11966 supersedes the fork's eager vendored renderer, public KaTeX copy, and root-font exclusion. Upstream bundles WOFF2 and canonicalizes math delimiters. The fork's styling and copy of the full equation when a selection starts or ends inside it remain.                                                                                                                                   |
| Client and agent tools | Kept upstream's `@getpaseo/client/node/lean` export, which already existed at the fork base. Preserved human sender metadata across durable delivery and first prompts, and the fork's usage tools. Upstream owns accepted-prompt ordering and agent subscriptions.                                                                                                                                       |
| Build and tests        | Upstream supplies the KaTeX dependency and platform-specific Vitest worker policy. The daemon Web builder keeps the fork's cache clearing.                                                                                                                                                                                                                                                                |

## Deployment fingerprint candidates

Prefix each path below with `node_modules/@getpaseo/`. These are package
outputs to consider when the release is accepted. Refresh hashes of existing
entries from the actual installed release on each host.

- `client/dist/daemon-client-core.js` owns fork RPC behavior. `client/dist/daemon-client.js` and `client/dist/node/lean.js` retain their paths.
- `protocol/dist/schedule/rpc-schemas.js`, `protocol/dist/paseo-tool-presentation/catalog.js`, and `protocol/dist/generated/validation/message-defaults.js` cover the schedule wire definitions, tool presentation, and generated defaults.
- `plugin/dist/server/acp.js` and `plugin/dist/server/acp-internal/observer-session-tree.js` cover the ACP options and upstream nested subsession bookkeeping.
- `server/dist/server/server/plugins/usage-sources/index.js` and `server/dist/server/server/agent/tools/paseo-tools.js` cover source gating and usage tools.
- `server/dist/server/server/agent/agent-subscriptions/index.js` replaces the former finish-subscriptions entry point.
- `server/dist/server/builtin-plugins/antigravity-provider/server/subagents.ts`, `subagent-transcript.ts`, and `tool-calls.ts` cover child restore, nested sessions, and todo mapping. This package ships the built-in plugin sources in the server dist.

## Original merge conflicts

- Release, workflow and packaging-only overlaps use the v0.22.3 versions.
- App overlaps carry the fork behaviors into the new sidebar, navigation, schedule and Markdown paths.
- ACP and Antigravity overlaps combine fork background work with upstream session observers and restore.
- Server overlaps retain scoped usage, resource receipts and sender metadata in upstream creation, message delivery, and subscription paths.

```text
.github/workflows/android-apk-release.yml
.github/workflows/ci.yml
.github/workflows/desktop-release.yml
.github/workflows/npm-release.yml
CHANGELOG.md
CHANGELOG.zh-CN.md
CLAUDE.md
docs/markdown-renderer.md
docs/release.md
package-lock.json
package.json
packages/app/package.json
packages/app/src/agent-stream/view.tsx
packages/app/src/app/_layout.tsx
packages/app/src/app/h/[serverId]/workspace/[workspaceId]/index.tsx
packages/app/src/appearance/apply-root-font.web.ts
packages/app/src/assistant-selection-copy/content.web.ts
packages/app/src/attachments/service.ts
packages/app/src/components/markdown/renderer.tsx
packages/app/src/components/markdown/renderers.web.tsx
packages/app/src/components/schedules/schedule-row.tsx
packages/app/src/components/sidebar-workspace-list.tsx
packages/app/src/components/sidebar/sidebar-model.tsx
packages/app/src/components/sidebar/sidebar-nav-rows.tsx
packages/app/src/components/sidebar/sidebar-projection.test.ts
packages/app/src/components/sidebar/sidebar-workspace-row-content.tsx
packages/app/src/components/sidebar/workspace-meta-row/index.tsx
packages/app/src/composer/actions.test.ts
packages/app/src/composer/submit.ts
packages/app/src/file-panels/file/daemon-session.ts
packages/app/src/hooks/use-global-new-workspace-action.ts
packages/app/src/hooks/use-sidebar-workspaces-list.ts
packages/app/src/navigation/host-runtime-bootstrap.ts
packages/app/src/runtime/directory-sync/index.ts
packages/app/src/runtime/replica-cache/index.test.ts
packages/app/src/screens/new-workspace-screen.tsx
packages/app/src/screens/schedules-screen.tsx
packages/app/src/screens/workspace/workspace-screen.tsx
packages/app/src/stores/sidebar-view-store.ts
packages/app/src/utils/favicon-status.test.ts
packages/cli/package.json
packages/client/package.json
packages/desktop/package.json
packages/desktop/src/daemon/daemon-manager.ts
packages/desktop/src/features/attachments.test.ts
packages/desktop/src/features/attachments.ts
packages/desktop/src/main.ts
packages/expo-two-way-audio/package.json
packages/highlight/package.json
packages/plugin/package.json
packages/plugin/src/server/acp-internal/connection.ts
packages/plugin/src/server/acp.ts
packages/protocol/package.json
packages/react-native-enriched-markdown/lib/module/web/EnrichedMarkdownText.js
packages/react-native-enriched-markdown/lib/module/web/katex.js
packages/react-native-enriched-markdown/lib/module/web/renderers/KaTeXRenderer.js
packages/react-native-enriched-markdown/lib/typescript/src/web/katex.d.ts
packages/react-native-enriched-markdown/package.json
packages/react-native-enriched-markdown/src/web/EnrichedMarkdownText.tsx
packages/react-native-enriched-markdown/src/web/katex.ts
packages/react-native-enriched-markdown/src/web/renderers/KaTeXRenderer.tsx
packages/relay/package.json
packages/server/package.json
packages/server/src/server/agent/agent-manager.test.ts
packages/server/src/server/agent/agent-manager.ts
packages/server/src/server/agent/agent-messages/delivery.test.ts
packages/server/src/server/agent/agent-messages/delivery.ts
packages/server/src/server/agent/agent-messages/envelope.test.ts
packages/server/src/server/agent/agent-messages/guidance.ts
packages/server/src/server/agent/agent-prompt.ts
packages/server/src/server/agent/create-agent/create.test.ts
packages/server/src/server/agent/create-agent/create.ts
packages/server/src/server/agent/finish-subscriptions/finish-subscriptions.test.ts
packages/server/src/server/agent/finish-subscriptions/index.ts
packages/server/src/server/agent/mcp-server.test.ts
packages/server/src/server/agent/plugin-provider.ts
packages/server/src/server/agent/providers/claude/agent.ts
packages/server/src/server/agent/providers/codex-app-server-agent.ts
packages/server/src/server/agent/providers/opencode/v2/agent.test.ts
packages/server/src/server/agent/tools/paseo-tools.ts
packages/server/src/server/bootstrap.ts
packages/server/src/server/daemon-e2e/agent-message-behaviors.test.ts
packages/server/src/server/daemon-e2e/claude-steer-finish.real.e2e.test.ts
packages/server/src/server/plugins/usage-sources/index.ts
packages/server/src/server/session.test.ts
packages/server/src/server/session.ts
packages/server/src/server/websocket-server.ts
packages/server/vitest.config.ts
packages/website/package.json
plugins/antigravity-provider/server/provider.test.ts
plugins/antigravity-provider/server/provider.ts
plugins/package.json
public-docs/cli.md
public-docs/mcp.md
scripts/ci-workflow.test.mjs
scripts/publish-release-packages.mjs
scripts/publish-release-packages.test.mjs
```

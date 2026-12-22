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
- `server/dist/server/server/agent/agent-subscriptions/index.js` replaces the former finish-subscriptions entry point. `server/dist/server/server/agent/former-acp-providers.js` now owns compatibility for legacy Antigravity handles.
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

## Verification commands

The worktree used Node 22.24.0, npm 11.20.0, and worktree-local npm and
Playwright caches. Run commands from the repository root unless they include
a workspace or directory selector.

```sh
npm ci
npm run build:server
npm run build --workspace=@getpaseo/plugin
npm run build --workspace=@getpaseo/server
npm run build --workspace=@getpaseo/cli
for workspace in protocol client plugin server cli app builtin-plugins; do
  npm run typecheck --workspace="@getpaseo/$workspace"
done

EXPO_PUBLIC_PASEO_DEFAULT_SERVER_ID=srv_SEG9hCDOBv2a \
EXPO_PUBLIC_PASEO_DEFAULT_PROFILE_ID=agy-gemini-4-neon-high \
EXPO_PUBLIC_PASEO_HOST_PROFILE_IDS='{"srv_u8gICkIrpwaZ":"agy-gemini-4-neon-high","srv_SEG9hCDOBv2a":"agy-gemini-4-neon-high"}' \
env -u PASEO_WEB_PLATFORM npm run build:web --workspace=@getpaseo/app -- --clear
```

The root server build compiled the dependency packages, then stopped on a
session merge error. The explicit workspace builds above passed after
correction. The Web export passed and includes both configured host IDs,
the profile, and 20 KaTeX WOFF2 files.

### Targeted Vitest commands

```sh
npm exec --workspace=@getpaseo/protocol -- vitest run --maxWorkers=2 \
  src/messages.test.ts \
  src/usage-summary.test.ts
npm exec --workspace=@getpaseo/client -- vitest run --maxWorkers=2 \
  src/daemon-client.test.ts
npm exec --workspace=@getpaseo/plugin -- vitest run --maxWorkers=2 \
  src/boundaries.test.ts \
  src/server/acp.test.ts
npm exec --workspace=@getpaseo/server -- vitest run --maxWorkers=2 --reporter=dot --reporter=json --outputFile=.dev/upgrade-test-server.json \
  src/server/agent/agent-manager.test.ts \
  src/server/agent/agent-messages/delivery.test.ts \
  src/server/agent/agent-messages/durability.test.ts \
  src/server/agent/agent-messages/envelope.test.ts \
  src/server/agent/agent-messages/internal/store-contract.test.ts \
  src/server/agent/create-agent/create.test.ts \
  src/server/agent/mcp-server.test.ts \
  src/server/agent/plugin-provider.test.ts \
  src/server/agent/providers/acp-agent.test.ts \
  src/server/agent/resource-decisions.test.ts \
  src/server/agent/runtime-context.test.ts \
  src/server/plugins/lifecycle/handlers.test.ts \
  src/server/plugins/usage-sources/index.test.ts \
  src/server/schedule/service.test.ts \
  src/server/session.test.ts \
  src/server/session.workspaces.test.ts \
  src/server/session/provider/provider-catalog-session.test.ts \
  src/server/session/usage/usage-session.test.ts \
  src/services/quota-fetcher/account-router.test.ts \
  src/services/quota-fetcher/providers/claude-keychain.test.ts \
  src/services/quota-fetcher/service.test.ts \
  src/services/quota-fetcher/usage.test.ts
npm exec --workspace=@getpaseo/cli -- vitest run --maxWorkers=2 \
  src/commands/usage/index.test.ts
npm exec --workspace=@getpaseo/app -- vitest run --maxWorkers=2 --project unit \
  src/agent-profiles/internal/profile-appearance.test.ts \
  src/agent-stream/error-recovery.test.ts \
  src/appearance/apply-root-font.test.ts \
  src/background-tasks/model.test.ts \
  src/components/markdown/math.test.ts \
  src/components/provider-icon-name.test.ts \
  src/components/sidebar/sidebar-nav-rows.test.ts \
  src/components/sidebar/workspace-meta-row/meta-items.test.ts \
  src/components/sidebar/workspaces/internal/projection.test.ts \
  src/composer/actions.test.ts \
  src/composer/submit.test.ts \
  src/create-agent-preferences/draft-launch-selection.test.ts \
  src/create-agent-preferences/launch-defaults.test.ts \
  src/hooks/use-agent-form-state.test.tsx \
  src/hooks/use-sidebar-workspaces-list.test.ts \
  src/navigation/host-runtime-bootstrap.test.ts \
  src/provider-usage/use-provider-usage.test.tsx \
  src/runtime/directory-sync/index.test.ts \
  src/runtime/optional-cache-reader.test.ts \
  src/runtime/replica-cache/index.test.ts \
  src/runtime/use-connection-statuses.test.tsx \
  src/schedules/schedule-derivation.test.ts \
  src/screens/new-workspace-initial-context.test.ts \
  src/stores/sidebar-view-store.test.ts \
  src/stores/sidebar-view-sync.test.ts \
  src/utils/browser-tab-metadata.test.ts \
  src/utils/favicon-status.test.ts
npm exec --workspace=@getpaseo/app -- vitest run --maxWorkers=2 --project browser \
  src/background-tasks/components.browser.test.tsx \
  src/components/markdown/renderer.browser.test.tsx \
  src/provider-usage/accounts.browser.test.tsx
npm exec --workspace=@getpaseo/builtin-plugins -- vitest run --maxWorkers=2 \
  antigravity-provider/server/background-tasks.test.ts \
  antigravity-provider/server/instructions.test.ts \
  antigravity-provider/server/provider.test.ts \
  antigravity-provider/server/usage.test.ts
npm exec --workspace=@getpaseo/client -- vitest run --maxWorkers=2 src/node/lean.test.ts
PASEO_PASSWORD='' npm exec --workspace=@getpaseo/server -- vitest run --maxWorkers=2 \
  src/services/quota-fetcher/account-router.test.ts src/server/schedule/service.test.ts
PASEO_PASSWORD='' npm exec --workspace=@getpaseo/server -- vitest run --maxWorkers=1 \
  src/server/plugins/lifecycle.e2e.test.ts \
  -t 'agent creation hooks change the provider and environment|plugins observe turns'
```

The server batch reported five initial failures. Four schedule tests needed
to start the upstream dispatch gate, and one credential fixture needed a
file unlink. All 98 cases in the two affected files passed after the fixes.
The final server total combines the unaffected files and the rerun.

| Scope                             | Passed | Failed | Skipped |
| --------------------------------- | -----: | -----: | ------: |
| Protocol                          |     50 |      0 |       0 |
| Client including lean             |    324 |      0 |       0 |
| Plugin SDK                        |    356 |      0 |       0 |
| Antigravity built-in              |    121 |      0 |       0 |
| Server unit                       |   1998 |      0 |       8 |
| Server plugin lifecycle selection |      2 |      0 |      18 |
| CLI Vitest                        |     15 |      0 |       0 |
| App unit                          |    478 |      0 |       0 |
| App Chromium                      |     22 |      0 |       0 |

### Browser and CLI integration commands

```sh
npm exec --workspace=@getpaseo/app -- playwright install chromium
PASEO_PASSWORD='' E2E_WEB_DIST_DIR="$PWD/packages/app/dist" \
npm exec --workspace=@getpaseo/app -- playwright test --project=browser --workers=2 \
  --output="$PWD/.dev/upgrade-0223/e2e-clean-results" \
  e2e/browser/context-hud.spec.ts e2e/browser/error-recovery.spec.ts \
  e2e/browser/schedules-edit-model-hydration.spec.ts e2e/browser/sidebar-context-menu.spec.ts \
  e2e/browser/sidebar-workspace-mark-unread.spec.ts
(cd packages/cli && PASEO_PASSWORD='' node --import tsx tests/31-schedule.test.ts)
```

Playwright passed all 18 tests against the exported Web bundle. The first
Playwright run inherited a password from the interactive environment. The
isolated retry above passed. The standalone CLI schedule script exited 0
after its six scenario groups. All seven typecheck commands passed.

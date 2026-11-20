# Orca 项目说明

Orca 是一个 AI 编码代理编排器（AI Orchestrator）。它让 Claude Code、Codex 等编码代理并行运行，每个代理独占一个 git worktree，并提供终端、聊天、diff、浏览器和 CLI 的统一界面。工作可以跑在本机、WSL、远程 SSH 主机或云端。

- 版本：`1.4.214`（见 `package.json`）
- 技术栈：Electron 43 + React 19 + TypeScript 7
- 目标平台：macOS / Linux / Windows

本文是面向开发者的结构与架构说明。产品介绍见 `README.md`，协作规则见 `AGENTS.md`，环境搭建见 `docs/development.md`。

---

## 一、核心概念

理解代码前先理解这四个概念，代码里几乎所有命名都围绕它们。

**Workspace（工作区）**
一次隔离的工作环境。git 仓库的工作区是一个 worktree；也有不基于 git 的「文件夹工作区」。每个工作区有自己的终端、标签页、代理会话和状态。

**Worktree**
git worktree 的一对一映射。同一仓库可以并行开出多个 worktree，各自检出不同分支，互不干扰。这是「多个代理并行工作」的物理基础。

**Execution Host（执行主机）**
工作区实际运行在哪里。取值是 `local`（本机）、`wsl:<distro>`、`ssh:<target>`、`runtime:<environmentId>`（远端 Orca 服务）。几乎所有能力都要考虑「本机能做，远程主机能不能做」。

**Task Source（任务来源）**
面板里汇总的任务来自代码托管平台，目前支持 GitHub、GitLab、CNB 三家。三者都是仓库托管的 issue / PR(MR)，可以混合展示。

---

## 二、顶层目录

```
orca/
├── src/            应用源码（main / renderer / preload / shared / cli / packages）
├── mobile/         React Native (Expo) 手机客户端
├── cloud/          云端服务（独立 pnpm workspace）
├── native/         各平台原生模块（Rust / Swift / C++）
├── config/         构建脚本、electron-builder 配置、lint 与 tsconfig
├── docs/           开发者文档
├── resources/      打包进应用的静态资源
├── skills/         内置技能定义
├── examples/       示例插件
├── tests/          跨模块集成测试
└── out/            构建产物（不入库）
```

| 目录 | 大小量级 | 说明 |
|---|---|---|
| `src/` | 主战场 | 应用全部逻辑 |
| `mobile/` | 1.1G | Expo 应用，独立 pnpm 工程 |
| `native/` | 97M | 原生能力，按平台分目录 |
| `config/` | 36M | 构建与质量门禁配置 |
| `cloud/` | 4.1M | 云端服务，独立 workspace |

---

## 三、`src/` 的分层

这是 Electron 的标准四层，加上一个 CLI：

```
src/
├── main/       主进程：Node 环境，所有系统能力
├── renderer/   渲染进程：React UI
├── preload/    桥接层：向渲染进程暴露受限 API
├── shared/     共享代码：类型、协议、纯逻辑（无 IO）
├── cli/        命令行工具
├── packages/   内部库
└── wsl-guest/  WSL 客户端的宿主程序
```

### `src/main/` — 主进程（149 个顶层模块）

主进程拥有全部系统权限。模块按域划分，几个关键的：

| 目录 | 职责 |
|---|---|
| `git/` | git 全部操作，`git/worktrees/` 是 worktree 生命周期（创建、移动、删除、稀疏检出） |
| `pty/` | 伪终端管理，承载终端与代理进程 |
| `runtime/` | 运行时骨架：`runtime/rpc/` 是 RPC 分发核心，`runtime/hosts/` 是执行主机管理 |
| `agent-launch/` | 启动编码代理的统一入口 |
| `claude/`、`codex/`、`cursor/`、`amp/`、`copilot/`、`gemini/`、`opencode/`、`codebuddy/`、`zcode/`、`antigravity/`、`command-code/` | 各代理的适配层 |
| `github/`、`gitlab/`、`cnb/`、`bitbucket/`、`gitea/`、`azure-devops/` | 各代码托管平台客户端 |
| `browser/` | 内置浏览器与扩展系统 |
| `ssh/` | SSH 远程连接 |
| `daemon/` | 后台守护进程 |
| `plugins/`、`skills/` | 插件与技能加载 |
| `automations/` | 自动化规则 |
| `bots/`、`connector-cloud/` | 机器人集成（Slack / Linear / GitHub） |
| `ai-vault/`、`ai-vault-search/` | 本地 AI 资料库与检索 |
| `crash-reporting/` | 崩溃上报 |

### `src/renderer/src/` — 渲染进程

```
renderer/src/
├── app-shell/      应用骨架：顶层布局、页面挂载、启动与关闭
├── components/     95 个组件目录，按功能区划分
├── store/          Zustand 状态中枢
├── lib/            业务逻辑（无 React 依赖）
├── hooks/          可复用 React hooks
├── runtime/        与主进程通信的客户端封装
├── i18n/           11 种语言的本地化
└── assets/         样式与静态资源
```

**store 是渲染层的核心。** 用 Zustand，`store/slices/` 下按域切分（`settings`、`ssh`、`tabs`、`hosted-review`、`preflight`、`right-sidebar` 等），`store/index.ts` 组合成单一 store。跨切片的状态放在顶层文件（如 `store/workspace-layout/`）。

**components 按域组织**，几个大块的：

| 目录 | 职责 |
|---|---|
| `sidebar/` | 左侧工作区列表与卡片 |
| `task-page/` | 任务面板（多来源汇总） |
| `terminal/` | 终端渲染 |
| `editor/` | 代码编辑器 |
| `diff-comments/` | 代码评审 |
| `browser-pane/` | 内置浏览器面板 |
| `new-workspace/` | 新建工作区流程 |
| `settings/` | 设置页 |
| `dashboard/` | 代理活动总览 |
| `github-item-dialog/`、`gitlab-item-dialog/` | 任务详情浮层 |
| `ui/` | shadcn 基础组件，唯一的样式原语来源 |

### `src/preload/` — 桥接层

向渲染进程暴露受限的 `window.api`。每个能力一个文件（`api/github/`、`api/browser/`、`api/cnb/`…），通过 `ipcRenderer.invoke` 转发到主进程。渲染进程**永远不能**直接访问 Node 或文件系统，必须经过这一层。

### `src/shared/` — 共享层（123 个模块）

main 与 renderer 都能引用的代码，**不允许有 IO 副作用**，因此可以单元测试：

- `shared/rpc-contract/` — 全部 RPC 的参数与结果 Zod schema，是前后端的契约
- `shared/work-items/` — 任务来源的统一模型（provider、视图、分页、行归一化）
- `shared/execution-host/` — 执行主机的标识与能力
- `shared/git/`、`shared/github/`、`shared/gitlab/`、`shared/cnb/` — 各平台的纯逻辑
- 其余按域划分（`automations/`、`agent-launch/`、`plugins/`…）

### `src/cli/` — 命令行

与桌面端共享 `src/shared/`，因此 CLI 和 GUI 的行为一致。

---

## 四、数据流

```
渲染进程组件
   ↓ window.api.xxx()（preload 暴露）
preload/api/xxx.ts
   ↓ ipcRenderer.invoke
主进程 IPC handler
   ↓
main/ 业务模块（git / pty / github / …）
   ↓ 结果
渲染进程 store 更新 → 重新渲染
```

远端主机走另一条路：主进程通过 `runtime/rpc/` 把请求转发给远端 Orca 服务，远端执行后回传。**写代码时必须同时考虑本机与远端两条路径**，`shared/execution-host/` 提供了统一的判断依据。

---

## 五、质量门禁

项目有非常严格且自动化的门禁体系，`config/` 下大量 `*-baseline.txt` 是基线文件。

```bash
pnpm tc          # 全量类型检查（6 个桌面 project，移动端需单独选）
pnpm test        # 单元测试（4577 个测试文件）
pnpm lint        # oxlint，含自定义插件
pnpm check:changed   # 提交前必跑：针对改动文件的完整门禁
```

**类型检查分多个 project**，因为 main / renderer / cli / mobile 的目标环境不同：

| tsconfig | 覆盖 |
|---|---|
| `config/tsconfig.node.json` | 主进程与 Node 侧 |
| `config/tsconfig.tc.web.json` | 渲染进程 |
| `config/tsconfig.tc.cli.json` | CLI |
| `config/tsconfig.tc.bot-evals.json` | 机器人评测 |
| `config/tsconfig.test.pane-launch.json` | 带类型的 IPC 集成测试 |
| `src/packages/process-host/tsconfig.test.json` | process-host 包测试 |

移动端的 `mobile/tsconfig.json` 与 `mobile/tsconfig.test.json` 是独立安装的工程，根目录的 `tc`
不会包含它们，需要用 `--project` 单独指定。

针对性运行单个 project 更快：`pnpm tc:web`、`pnpm tc:node`、`pnpm tc:cli`。

**基线文件的作用**：像 `max-lines-baseline.txt`、`main-sync-fs-baseline.txt`、`react-compiler-bailout-baseline.txt` 记录了当前违规数量，只允许减少不允许增加。改到相关区域时要同步更新基线，否则门禁失败。

---

## 六、构建

```bash
pnpm dev                 # 开发模式（各 worktree 用独立端口，可并行）
pnpm build:desktop:assets  # 构建全部桌面资源
pnpm build:win           # Windows 安装包
pnpm build:mac           # macOS
pnpm build:linux         # Linux
```

构建链路（`build:desktop:assets` 依次执行）：

1. `build:wsl-guest` — WSL 宿主程序
2. `build:cli` — 命令行
3. `build:electron-vite` — 主进程 + preload + 渲染进程
4. `verify:built-skills-cli` — 校验内置技能
5. `build:web-from-renderer` — 从渲染产物投影出浏览器版
6. `build:mobile-web` — 手机 Web 客户端

打包配置在 `config/electron-builder.config.cjs`。**打包时仓库根目录的本地工具目录（如 `.codegraph/`）不会被自动排除，会显著撑大 `app.asar`**，已在配置中显式排除。

---

## 七、跨平台与多端

这是本项目的「第一等公民」，任何改动都要考虑四个方面（详见 `AGENTS.md`）：

1. **跨平台** — macOS / Linux / Windows。平台差异必须运行时判断，路径用 `path.join`，快捷键用 `CmdOrCtrl`。
2. **远端主机** — 功能在本地能做不算完成，还要能在 SSH / WSL / runtime 主机上工作。
3. **移动端** — `mobile/` 是独立的 Expo 工程，与桌面端通过 relay 通信。
4. **文件夹工作区** — 不是每个工作区都是 git worktree，不要假设存在仓库。

---

## 八、设计系统

所有 UI 工作必须遵循 `docs/STYLEGUIDE.md`：

- 颜色、字号、间距、阴影**只能用** `src/renderer/src/assets/main.css` 里定义的 token
- 组件优先用 `src/renderer/src/components/ui/` 下的 shadcn 原语
- 不要自创颜色值或字号档位

---

## 九、常见改动入口

| 想改什么 | 从哪里开始 |
|---|---|
| 工作区的创建/删除/移动 | `src/main/git/worktrees/` |
| 终端行为 | `src/main/pty/`、`src/renderer/src/components/terminal/` |
| 右键菜单、工作区操作 | `src/renderer/src/components/sidebar/workspace-actions/` |
| 任务面板与任务来源 | `src/renderer/src/components/task-page/`、`src/shared/work-items/` |
| 新增一个代码托管平台 | `src/shared/work-items/task-provider-descriptor.ts` 加一行，再补 `src/main/<platform>/` |
| 新增一个编码代理支持 | `src/main/agent-launch/` + `src/main/<agent>/` |
| 设置项 | `src/shared/settings/global-settings-types.ts` → `src/renderer/src/components/settings/` |
| 新增 RPC 方法 | `src/shared/rpc-contract/` 定义 schema → `src/main/runtime/rpc/methods/` 实现 → `src/preload/api/` 暴露 |
| 主题与样式 | `src/renderer/src/assets/main.css` |

---

## 十、开发须知

从 `AGENTS.md` 提炼的几条最常踩的：

- **复用优先**：写新逻辑前先找现有实现扩展，不要另起一套。
- **不要随意新建文件**：必须新建时说明理由，并清理自己产生的临时文件。
- **注释只写「为什么」**，一行以内，不复述代码。
- **文件名要有信息量**：禁止 `helpers`、`utils`、`common` 这类命名。
- **不默认加测试**：只在「回滚该改动测试就会失败」时才加。
- **提交前必跑** `pnpm check:changed`，且不能 `--no-verify`。
- **Electron UI 验证**要用 CDP 对隐藏渲染器截图，不能抢焦点、不能调 `show()`。

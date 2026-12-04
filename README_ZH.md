# SkyDraft — 英雄联盟宏观侦察与无畏征召（Fearless Draft）工作台

> **Cloud9 x JetBrains: Sky's The Limit Hackathon 2026** — *Category 2 (League of Legends): 宏观侦察与 BP 管理系统*  
> **在线演示（免登录免 Key）**：[https://maybe2325.github.io/skydraft-fearless/](https://maybe2325.github.io/skydraft-fearless/) | **AI 工作流案例研究**：[`AI_SHOWCASE.md`](AI_SHOWCASE.md) | **算法与方法论**：[`docs/METHODOLOGY.md`](docs/METHODOLOGY.md) | **English**：[`README.md`](README.md)

**SkyDraft** 是一款纯前端、确定性计算的 TypeScript 职业教练工作台，将**量化宏观侦察分析**与**跨局 Bo3/Bo5 无畏征召（Fearless Draft）状态机及 2-Ply Minimax 博弈推荐引擎**深度耦合在同一界面中。

---

## 核心痛点（Category 2 赛训难题）

在现代职业赛场 **无畏征召（Fearless Draft）** 赛制下，Bo3 / Bo5 已经不再是相互独立的单局 BP：

- 在 **全局无畏（Hard Fearless, `HARD`）** 规则下，每局结束都会永久锁定双方选出的 **10 名英雄**——到 BO5 决胜局（Game 5）时，多达 **40 个跨局锁定英雄 + 10 个当场禁用位 = 50 名英雄** 会同时移出可用英雄池。
- 传统表格与单局 BP 模拟器无法捕捉隐性的 **分路英雄池悬崖（Pool Cliff）**（例如对手上单或辅助在 Game 4 突然跌出熟练 `S`/`A` 级英雄池），也无法将打野开野路径、巢虫/小龙节奏偏好与 14 分钟对线资源倾斜直接接入 BP 评分，甚至容易在 Game 1/2 盲目消耗本方稀缺王牌英雄。

---

## 核心功能

1. **宏观侦察与原创矢量召唤师峡谷地图（`1 · Macro Scouting`）**
   - **打野路径香农熵（Shannon Entropy）**：基于 $H = -\sum p_i \log_2 p_i$ 与归一化熵 $H_{\text{norm}}$ 量化 6 类开野路径（`BOT_TO_TOP_FULL`、`TOP_TO_BOT_FULL`、`RAPTOR_INVADE_MID` 等）的可预测性，直接生成反制指令。
   - **资源置换矩阵与红蓝胜率拆解**：统计 6:00 虚空巢虫控制率、5:30 首条小龙控制率与平均时间、14:00 峡谷先锋镀层转换、20:00+ 大龙视野提前布控时长（秒）及跨图止损交换率。
   - **`@14m` 分路优先级向量**：汇总 `TOP` / `JGL` / `MID` / `BOT` / `SUP` 的 `GD@14`、`XPD@14`、`CSD@14`、游走次数、单杀率与一塔参与率，自动标注 `STRONG_SIDE`、`NEUTRAL`、`WEAK_SIDE`。
   - **无畏脆弱度指数（FVI）压缩表**：按压缩优先级排序对手五位选手，量化在核心熟练英雄被 Ban 或被无畏锁定后的胜率断崖与剩余熟练度深度。
   - **无版权风险 SVG 战术峡谷地图**：基于 `[0..100, 0..100]` 归一化坐标交互展示 `Early 0–6m`、`Mid 6–14m`、`Late 14m+` 阶段的打野轨迹、视野群、团战热区与资源布控点。
2. **跨局无畏征召实验室（`2 · Fearless Draft Lab`）**
   - 支持 **Hard Fearless (`HARD`)**、**Soft Fearless (`SOFT`)** 与 **Standard (`STANDARD`)** 三种模式及 `BO5` / `BO3` 赛制。
   - 精确还原职业赛事 **20 步 BP 序列**（`BAN_1 -> PICK_1 -> BAN_2 -> PICK_2`），内置 **跨局锁定墓地条（Fearless Graveyard）**、撤销/重置、**提交本局并进入下一局** 以及 **自动对手对练机器人（Sparring Bot）**。
   - **2-Ply Minimax 博弈顾问**：融合 **6 个教练可调权重维度**（`Meta 强度`、`阵容协同`、基于 `flexShares` 概率加权的 `摇摆位克制`、`宏观指令契合`、`对手英雄池压缩`、`系列赛资源保留惩罚`），对前序候选方案执行敌方最优反手（`ProjectedOpponentReply`）2 层前瞻推演，并实时计算阵容 `AD`/`AP`/`MIXED`/`TRUE` 伤害占比与开团/保护/清线诊断。
3. **系列赛英雄池悬崖矩阵（`3 · Series Pool Matrix`）**
   - 横向推演 Bo3/Bo5 每一局 **对手五路英雄池悬崖** 与 **我方阵容保留状态**，明确标注 `LOW`、`MODERATE`、`CRITICAL` 风险格及剩余熟练英雄缩写代号。
4. **纯前端遥测导入与一页式赛前简报（`4 · Coach Brief & Data I/O`）**
   - 浏览器本地直接解析 **GRID Esports `seriesState` JSON**、**SkyDraft JSON** 与 **训练赛 CSV**（内置一键加载示例样本）。
   - 生成并导出零幻觉的 **1 页式确定性赛前教练简报**（支持复制 Markdown、下载 `.md` 及 `@media print` 排版打印），同时提供可选、密钥仅存 `sessionStorage` 的 **BYOK 战术问答助手**。

---

## 系统架构

```mermaid
flowchart LR
  Input["内置预设 / GRID JSON / 训练赛 CSV"] --> Parser["gridParser.ts (数据解析与标准化)"]
  Parser --> Dataset["TeamScoutingDataset"]
  Dataset --> Scouting["scoutingEngine.ts (香农熵、资源矩阵、@14m、FVI)"]
  Fearless["fearlessEngine.ts (20步序列与跨局锁定)"] --> Scouting
  Scouting --> Directives["MacroScoutingReport & 宏观指令"]
  Directives --> Solver["recommendationEngine.ts (6维评分 + 2-Ply Minimax)"]
  Fearless --> Solver
  Fearless --> Matrix["SeriesPoolMatrix (红蓝双侧英雄池悬崖矩阵)"]
  Solver --> UI["4标签页原生 CSS 教练工作台 (src/components/*)"]
  Matrix --> UI
  Solver --> Brief["briefGenerator.ts (1页简报导出 + 可选 BYOK)"]
```

---

## 工作台实机截图

### 1. 宏观侦察与原创矢量召唤师峡谷战术地图
![宏观侦察与矢量召唤师峡谷地图](docs/screenshots/01-macro-scouting.png)

### 2. Game 5 决胜局无畏征召实验室（40+ 锁池与 2-Ply Minimax）
![Game 5 决胜局无畏征召实验室](docs/screenshots/02-fearless-draft-g5.png)

### 3. 多局系列赛英雄池断崖与保留矩阵
![多局系列赛英雄池悬崖矩阵](docs/screenshots/03-series-pool-matrix.png)

### 4. 赛前 1 页式教练简报与 GRID / CSV 遥测导入
![教练简报与 GRID/CSV 数据导入](docs/screenshots/04-coach-brief-grid-io.png)

---

## 快速启动

**环境要求**：Node.js `>= 20`（已在 Node 22 验证）及 `npm`。

```bash
# 1. 安装依赖
npm install

# 2. 启动 Vite 本地教练工作台
npm run dev

# 3. 严格 TypeScript 类型检查
npm run typecheck

# 4. 运行 Vitest 确定性引擎单元测试
npm test

# 5. 构建生产静态产物（tsc && vite build -> dist/）
npm run build
```

---

## JetBrains WebStorm / IntelliJ IDEA 集成开发工作流

项目仓库已提交可复用的 [`.idea/`](.idea/) 团队配置（并在 `.gitignore` 中排除个人局部 `workspace.xml`）：

- **一键运行配置（`.idea/runConfigurations/`）**：
  - `Dev Server` → `npm run dev`
  - `Vitest Engine Suite` → `npm run test`
  - `Production Build` → `npm run build`
  - `Playwright E2E Suite` → `npm run test:e2e`
- **静态检查规则（[`.idea/inspectionProfiles/Project_Default.xml`](.idea/inspectionProfiles/Project_Default.xml)）**：
  - 启用严格的 TypeScript 类型校验、无用符号/导入检查，以及 HTML 无障碍与 CSS 冗余符号检查（`HtmlRequiredLangAttribute`、`HtmlRequiredAltAttribute`、`HtmlFormInputWithoutLabel`、`CssUnusedSymbol`）。

详情请参阅 [`AI_SHOWCASE.md`](AI_SHOWCASE.md)。

---

## GRID Esports JSON 与训练赛 CSV 导入指南

切换至标签页 **`4 · Coach Brief & Data I/O`** 即可测试或导入外部赛训数据：
1. **一键加载内置样例**：
   - **GRID Series JSON**：[`public/sample-data/grid-series-sample.json`](public/sample-data/grid-series-sample.json)
   - **Scrim Telemetry CSV**：[`public/sample-data/scrim-telemetry-sample.csv`](public/sample-data/scrim-telemetry-sample.csv)
2. **本地文件上传**或**直接粘贴文本**，所有解析均在浏览器本地完成，不会向第三方服务器发送任何战队训练赛数据。

---

## 开源协议与免责声明

- **开源协议**：基于 [MIT License](LICENSE) 开源。
- **Riot Games 法律声明**：SkyDraft 未获得 Riot Games 的官方背书，亦不代表 Riot Games 或任何官方制作/管理人员观点。Riot Games 及相关资产均为 Riot Games, Inc. 的商标或注册商标。本应用全程使用无版权风险的战术字母代号与原创矢量 SVG 地图/分路图标，不包含任何 Riot 原画或 Data Dragon 资源。

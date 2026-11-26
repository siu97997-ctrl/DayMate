# Elsewise｜生活在别处

> Same moment, lived otherwise.

Elsewise 是一个轻陪伴式“工作方式观察”移动网页：用户打开页面，遇见一个别处生物，看看它此刻如何工作与生活。它不是宠物养成、打卡工具或职业测评，而是一段低负担的平行日常。

## 项目背景

我们经常看到职位名称，却很少看见劳动发生的具体瞬间。Elsewise 将抽象的职业信息转成有时间节律、有角色语气的工作片段，让用户在几分钟内理解不同的人如何安排一天、使用工具和面对工作。

产品定位是：轻陪伴 + 微型工作方式见闻 + 审美化互动。它不宣称解决孤独、职业选择或效率问题。

## 目标用户

- 在工作或学习间隙想获得一点新鲜感的移动端用户
- 对不同工作方式、职业和行业细节感到好奇的人
- 喜欢轻量互动、角色叙事和视觉内容，但不想被任务和打卡绑定的人

## 核心体验

1. 打开“今日别处生物”，看到当天角色、真实本地时间、当前活动和对应场景图。
2. 点击角色，看到符合其人设的状态气泡；气泡约 10 秒后以泡泡破裂动画消失。
3. 输入关于角色工作方式、职业或行业的问题；预设事实优先，再由已部署的 DeepSeek 服务端代理回答。
4. 打开“别处生物图鉴”，浏览已经遇见的别处生物；路演可用 `?preview=1` 预览并切换全部角色。

## 当前已实现

- 5 位别处生物：数字游民、早班手艺人、在轨协作、独立内容创作、野外长期蹲守。
- 每位别处生物拥有独立的活动时间表，按照用户本地时间选择当前状态。
- 正常模式每天固定一位别处生物；角色选择和图鉴收藏保存在当前浏览器的 `localStorage` 中。
- 按角色和活动组织的场景 PNG；活动图片缺失时回退到角色主图。
- 今日页与“别处生物图鉴”双页面，无路由依赖；图鉴支持分页、滑动和角色简介。
- 像素风时间显示、响应式移动端布局、角色轻微呼吸与阴影动效。
- 角色点击气泡、提问输入框、键盘操作和气泡自动消失动画。
- `api/chat.ts` 已部署为 DeepSeek 服务端代理：先匹配固定问答/事实/当前状态，再调用模型。

## 技术栈

- React 19 + TypeScript
- Vite 8
- 原生 CSS 与 SVG
- 浏览器 `localStorage`（每日别处生物与图鉴收藏）
- 原生 Pointer Events 与键盘事件
- DeepSeek Chat API（通过 `api/chat.ts` 服务端代理）
- GitHub 版本管理；静态前端可部署到腾讯云等托管平台

项目不使用 UI 框架、拖拽库或其他运行时依赖，便于快速修改和路演部署。

## 创新点

1. **从职业标签转向工作方式观察**：呈现“此刻正在做什么”，而不是只展示职位名称。
2. **每个角色有自己的时间节律**：同一别处生物会在一天中经历不同活动，形成连续的平行日常。
3. **观察而非操控**：用户偶尔靠近、点击和提问，不需要喂养、打卡或完成任务。
4. **可控内容与开放问答结合**：人设、事实白名单和活动状态先保证稳定性，再把开放问题交给模型。
5. **零登录、低负担**：打开即看，数据优先保存在本地，适合碎片时间和现场演示。

## 本地运行

```bash
npm install
npm run dev
```

常用检查命令：

```bash
npm run lint
npm run build
npm run preview
```

路演预览模式：在开发地址后加 `?preview=1`，例如 `http://localhost:5173/?preview=1`。

## 桌宠开发预览

在项目目录运行 `npm ci`，然后运行 `npm run desktop:start`。首次启动可能需要联网下载 Electron 运行时。

麦麦出现在屏幕右下角。鼠标悬停时显示名字和职业。用鼠标左键按住角色即可拖动，右键点击角色后可选择「隐藏」。在 Windows 任务栏右侧的系统托盘找到 Elsewise 图标，单击切换显示状态，或右键选择显示、隐藏和退出。图标也可能在 `^` 展开的区域内。

场景按电脑本地时间变化。短点麦麦查看当前活动的台词，右键可以切换「始终置顶」。拖动和调整置顶后，偏好会保存在本机。

短点麦麦后，点击下方的「你想了解麦麦什么？」并在原位输入。按 Enter 或点「发送」，在角色头顶读到回复。按 Esc 收起输入。当前活动和已有职业问答在本机回答。配置好在线服务后，其它问题会发送给 Elsewise 服务端和 DeepSeek。

开发验收时，右键麦麦并选择「时间预览」，可直接切换到任一活动时段并查看场景和台词。预览固定在该时段的开始时间，直到选择其他时段或「恢复真实时间」。

要验证跨时段自动切换，先从托盘退出正在运行的桌宠，再运行 `npm run desktop:start -- --pet-time=15:59:40`。模拟时间从 15:59:40 正常向前走，20 秒后进入剪辑。可从右键菜单恢复真实时间。

开发进度、下一项任务和验收条件见 [桌宠首版 PRD](docs/desktop-mvp.md)。

### 本地联调桌宠 AI

在 `.env.local` 配置以下服务端环境变量。

```dotenv
ELSEWISE_DESKTOP_AI=1
DEEPSEEK_API_KEY=在此填写你的开发密钥
```

运行 `npm run desktop:start`。命令会在本机启动问答服务，并在桌宠退出时关闭服务。要用已有问答服务，可在启动前设置 `ELSEWISE_CHAT_ENDPOINT` 为完整的问答地址。密钥只由提供 `/api/chat` 的服务端读取。

Windows 线上试玩版需要公开的桌宠问答 HTTPS 地址，服务端需启用 AI 和共享每日额度。安装包支持 `/api/desktop-chat` 与 `/api/chat`。`.vercelignore` 会排除本地 `.env` 文件和桌面打包产物。

部署准备好后，在 Windows x64 上用 PowerShell 构建。

```powershell
$env:ELSEWISE_CHAT_ENDPOINT = 'https://替换为实际域名/api/desktop-chat'
npm run desktop:make:win:online
```

命令会先提交一个开放问答，确认无需登录即可从线上接口收到 DeepSeek 回复。通过后生成 `release-desktop/Elsewise-Setup-0.1.0-beta.3-win-x64.exe`。安装包只保存公开 HTTPS 地址。

### 用 CloudBase 部署桌宠问答

在 Windows 上用 `npm run cloudbase:build` 生成入口文件，再将 `dist-cloudbase/index.js` 和 `dist-cloudbase/package.json` 压缩到 ZIP 根目录。部署包只包含桌宠问答代码。

1. 在 CloudBase 的「PostgreSQL → SQL 编辑器」里执行 [`cloudbase/desktop-ai-quota.sql`](cloudbase/desktop-ai-quota.sql)。额度表和扣减函数只授予后端服务角色。
2. 使用普通云函数 `elsewise-desktop-chat`，运行环境为 Node.js 20.19 或更新版本，入口为 `index.main`。在「函数配置 → API Key 设置」为该函数注入环境的后端 API Key，变量名为 `CLOUDBASE_APIKEY`。设置 `ELSEWISE_DESKTOP_AI=1`、`DEEPSEEK_API_KEY` 与 `ELSEWISE_DESKTOP_AI_DAILY_LIMIT=50`，然后上传并部署新的 ZIP。
3. 在 HTTP 网关将 `/api/desktop-chat` 指向此函数。用真实测试问题验证 `source: deepseek` 和 `dailyQuota: true`，再构建 `beta.3` 安装包。

每日额度默认 50 次，按北京时间零点重置。发起模型调用前扣减一次，包括模型返回错误的调用。固定问答直接返回，数据库调用失败时暂停模型调用。`ELSEWISE_DESKTOP_AI_DAILY_LIMIT=0` 会暂停模型问答，调回正数后继续使用当日额度。黑客松上海环境的 `/api/chat` 由 `elsewise-chat` 提供，桌宠测试请求在该旧地址会收到 HTTP 400。联调用默认 HTTPS 域名，公开发布使用稳定的自定义域名。

### 构建 Windows 试玩安装包

在 Windows x64 开发机上运行 `npm ci` 和 `npm run desktop:make:win`。首次构建需要下载打包工具。安装程序生成在 `release-desktop/`，文件名为 `Elsewise-Setup-<版本>-win-x64.exe`。可把安装程序和 [试玩说明](docs/desktop-windows-trial.md) 一起发给测试者。

## 项目结构

```text
src/
  data/workmates.ts       别处生物、人设、事实、活动时间表
  lib/time.ts             本地时间与每日别处生物选择
  lib/collection.ts       localStorage 图鉴收藏
  lib/chat.ts             前端问答请求
  components/             今日页、图鉴、输入框和气泡组件
  App.tsx                 两页状态切换
  App.css                 页面视觉样式
api/
  chat.ts                 DeepSeek 服务端代理
public/
  brand/                  品牌图片
  characters/             角色主图
  scenes/                 按角色/活动组织的场景图
```

## 开发过程

- **M0**：Vite + React + TypeScript 工程初始化与本地版本管理
- **M1.1**：两页页面骨架、提问入口、角色信息与基础交互
- **M2.x**：5 位别处生物、各自活动时间表、角色气泡、本地图鉴收藏
- **M3 / M3.1**：角色素材、按活动切换场景图、路演预览模式
- **M4 / M4.1**：DeepSeek 代理、当前时间与固定事实约束、错误降级
- **M5**：图鉴布局、品牌视觉和移动端 UI 收口

## 部署与 API 说明

构建后，`dist/` 是可直接发布的静态前端产物：

```bash
npm run build
```

黑客松现场使用了腾讯云开发 CloudBase 的[体验链接](https://dreamcore-tarot-d5fv5qk40c38b7f7-1466810715.tcloudbaseapp.com/)。产品负责人已确认该链接仍能打开 Elsewise 展示页，并在控制台找到上海环境 `dreamcore-tarot-d5fv5qk40c38b7f7`。

仓库也记录了 Vercel 网页部署。该方式由 Vite 构建前端，`api/chat.ts` 作为同源 Serverless Function 提供 `/api/chat`。服务端配置：

```text
DEEPSEEK_API_KEY=你的服务端密钥
```

密钥不能写进前端、不能使用 `VITE_` 前缀，也不能提交到 Git。线上链接和 API 状态以实际部署后的首页与 `/api/chat` 验证为准。

## 后续计划

- 持续监控 DeepSeek 函数，补充超时、限流、错误降级和成本控制
- 校验每个活动的多张场景图，完善图片与时间线的映射和切换策略
- 继续优化轻微角色动效，并关注低端手机性能
- 增加更多工作方式与可核对的职业资料
- 补充自动化测试、无障碍检查和真实手机 QA
- 如有跨设备需求，再考虑把本地收藏迁移到后端

## 隐私与当前限制

项目不需要登录。每日别处生物和图鉴收藏默认只保存在当前浏览器，不会自动跨设备同步。DeepSeek 密钥只配置在提供问答接口的服务端。

`docs/brief.md` 记录的是早期 M1.1 范围，README 以当前代码实现为准。

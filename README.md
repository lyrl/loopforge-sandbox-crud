# loopforge-sandbox-crud

LoopForge 试跑用的沙盒仓库：按「PRD + 原型 → 模块交付」流程，由 agent 分轮做出一个前后端完整的增删改查模块。

- 需求：[docs/prd.md](docs/prd.md)
- 原型：[docs/prototype/index.html](docs/prototype/index.html)（只作界面与交互参考，不是要实现的代码）

## 技术约束
- 后端：Node.js（≥20）+ Express，数据存 SQLite（优先 Node 内置 `node:sqlite`，不可用时用 `sql.js`，不要引入需要本地编译的依赖）。目录 `backend/`。
- 前端：Vue 3 + Vite + TypeScript，目录 `frontend/`，不引入 UI 组件库。
- 接口前缀 `/api/v1`；接口契约以 `docs/specs/001-report-template/api.md` 为准（由需求理解节点生成）。
- 每个目录必须提供可直接运行的 `npm test`（后端为接口测试，前端为 `vue-tsc --noEmit` + 构建）。
- 后端 `npm start` 启动服务，端口读环境变量 `PORT`（默认 3000）。
- 前端 `vite.config.ts` 的 `server.proxy` 与 `preview.proxy` 都把 `/api` 代理到 `http://localhost:3000`；页面里接口一律用相对路径 `/api/v1/...`，不写死主机。

## 联调冒烟检查
`bash scripts/smoke.sh` 会启动后端、构建前端并用 `vite preview` 起页面，再用无头浏览器打开列表页，检查：页面确实调用了 `/api/v1`、接口返回的数据显示在页面上、没有错误提示。退出码 0 才算通过，结果与截图在 `smoke-output/`。

`scripts/` 由流程维护，开发节点不要修改；流程里的冒烟节点使用 `origin/main` 上的版本。

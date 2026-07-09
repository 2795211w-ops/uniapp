# PDF 工具箱

微信小程序 PDF 处理工具，通过激励视频广告变现。

## 功能

- **PDF 合并** - 多个 PDF 按顺序合并为一个
- **PDF 拆分** - 提取 PDF 指定页面
- **图片转 PDF** - 多张图片合成 PDF

## 技术栈

| 层 | 技术 |
|----|------|
| 前端 | uni-app (Vue 3) + Pinia |
| 后端 | Express + BullMQ + Redis |
| PDF 处理 | pdf-lib |
| 数据库 | SQLite (better-sqlite3) |

## 快速开始

### 1. 环境要求

- Node.js >= 18
- Redis >= 6.0
- 微信开发者工具

### 2. 启动后端

```bash
# 进入后端目录
cd server

# 安装依赖
npm install

# 确保 Redis 已启动
redis-server --daemonize yes

# 启动 API 服务（终端1）
npm run dev

# 启动任务 Worker（终端2）
npm run worker
```

API 服务地址：`http://localhost:3000`  
健康检查：`http://localhost:3000/api/health`

### 3. 启动前端

```bash
# 回到项目根目录
cd ..

# 安装依赖
npm install

# 编译微信小程序
npm run dev:mp-weixin
```

### 4. 微信开发者工具

1. 打开微信开发者工具
2. 导入项目 → 选择 `dist/dev/mp-weixin` 目录
3. AppID 填写你自己的（或选"测试号"）
4. 在「详情 → 本地设置」中勾选 **「不校验合法域名」**

### 5. 测试流程

```
首页选择功能 → 选择文件 → 上传处理 → 完成后跳转结果页
→ 点击"观看广告后下载" → 激励视频播放（开发阶段测试广告）
→ 完整观看 → 下载文件
```

## 上线清单

上线前需要修改以下配置：

| 文件 | 配置项 | 说明 |
|------|--------|------|
| `manifest.json` | `mp-weixin.appid` | 填写你的小程序 AppID |
| `src/config.js` | `apiBaseUrl` | 替换为你的 HTTPS 服务器域名 |
| `src/config.js` | `adUnitIds.rewardedVideo` | 替换为正式广告单元ID |
| 微信公众平台 | 小程序后台 → 开发管理 → 服务器域名 | 添加 request/uploadFile/downloadFile 合法域名 |

## 目录结构

```
├── src/                    # 前端源码
│   ├── pages/
│   │   ├── index/          # 首页（功能入口）
│   │   ├── tool/           # 功能页（文件选择+上传+处理）
│   │   └── result/         # 结果页（激励视频→下载）
│   ├── utils/
│   │   ├── ad.js           # 广告 SDK（含兜底逻辑）
│   │   ├── api.js          # 后端 API 封装
│   │   └── upload.js       # 文件选择工具
│   └── config.js           # 环境配置
├── server/                 # 后端源码
│   └── src/
│       ├── routes/         # API 路由
│       ├── services/       # PDF 处理服务
│       ├── workers/        # 任务消费者
│       ├── queue/          # 任务队列
│       └── utils/          # 工具（数据库、文件管理）
└── PDF工具箱方案.md         # 完整方案文档
```

## 生产部署

```bash
# 服务器安装依赖
sudo apt install -y redis-server
npm install -g pm2

# 启动后端
cd server
npm install --production
pm2 start src/index.js --name pdf-api
pm2 start src/workers/processor.js --name pdf-worker
pm2 save && pm2 startup
```

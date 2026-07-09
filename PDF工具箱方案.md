# PDF 工具箱 - 微信小程序变现方案

## Context

开发一款微信小程序「PDF 工具箱」，通过广告（激励视频为主）实现变现。个人主体开发，纯广告模式（不涉及微信支付）。用户上传 PDF 文件 → 后台处理 → 观看激励广告 → 下载处理后的文件。

---

## 1. 产品定位

**一句话**：免费好用的 PDF 处理工具，看 15 秒广告即可下载处理结果。

**目标用户**：学生（交作业）、职场人（发简历/签合同）、有 PDF 处理需求的微信用户。

**差异化**：竞品大多限制每日次数或付费，我们走「每次看广告免费」路线，转化率更高。

---

## 2. 功能模块

### 2.1 核心功能

| 功能 | 描述 | 优先级 |
|------|------|--------|
| PDF 转 Word | 上传 PDF → 转换 .docx → 下载 | P0 |
| PDF 合并 | 多个 PDF 按顺序合并为一个 | P0 |
| PDF 拆分 | 提取指定页面，生成新 PDF | P1 |
| 图片转 PDF | 多张图片合成一个 PDF | P1 |
| PDF 压缩 | 减小文件体积 | P1 |

### 2.2 辅助功能

| 功能 | 描述 | 优先级 |
|------|------|--------|
| 处理历史 | 展示最近处理记录，7天内可重新下载 | P2 |
| 文件预览 | 在线预览 PDF 内容 | P2 |
| 页面选择 | 拆分/提取时可视化选页面 | P2 |

---

## 3. 技术架构

### 3.1 整体架构

```
┌─────────────────────────────────────────────────────┐
│                  微信小程序 (uni-app)                  │
│  ┌─────────┐  ┌─────────┐  ┌──────────┐            │
│  │ 首页入口 │  │ 功能页面 │  │ 结果/下载 │            │
│  └─────────┘  └─────────┘  └──────────┘            │
│       │             │              │                 │
│       └─────────────┴──────────────┘                │
│                     │                               │
│           ┌─────────▼──────────┐                    │
│           │   广告 SDK 封装层   │                    │
│           │ (激励视频/插屏/Banner)│                  │
│           └────────────────────┘                    │
└─────────────────────┬───────────────────────────────┘
                      │ HTTPS (轮询进度)
┌─────────────────────▼───────────────────────────────┐
│                  后端服务 (Node.js)                   │
│  ┌──────────┐  ┌──────────┐  ┌──────────────────┐  │
│  │ API 网关  │  │ 任务队列  │  │ 文件处理 Worker   │  │
│  │ (Express)│  │ (BullMQ)  │  │ (pdf-lib +       │  │
│  │          │  │ + Redis)  │  │  LibreOffice)    │  │
│  └──────────┘  └──────────┘  └──────────────────┘  │
│                                                     │
│  ┌──────────────────────────────────────────────┐   │
│  │              文件存储 (本地 + 腾讯云COS)        │   │
│  └──────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────┘
```

### 3.2 技术选型

| 层 | 技术 | 理由 |
|----|------|------|
| **前端框架** | uni-app (Vue 3) | 一套代码编译微信小程序，后期可扩展多端 |
| **状态管理** | Pinia | Vue 3 官方推荐，轻量 |
| **UI 组件库** | uni-ui | uni-app 官方组件库 |
| **后端框架** | Express (Node.js) | 生态成熟，与前端统一语言 |
| **PDF 处理** | pdf-lib | 合并、拆分、图片转PDF（纯JS，无需外部依赖） |
| **PDF→Word** | LibreOffice headless | 免费，转换质量最好 |
| **PDF 压缩** | Ghostscript | 行业标准压缩工具 |
| **任务队列** | BullMQ + Redis | 异步处理长任务，支持进度回调 |
| **文件存储** | 腾讯云 COS | 微信生态内下载速度快，成本低 |
| **服务器** | 腾讯云轻量应用服务器 | ¥68/月，2核4G起步 |

### 3.3 为什么用 LibreOffice 而不是付费 API

- 免费无限制，成本可控
- 转换质量是开源的标杆
- 需要服务器上有 LibreOffice 环境（一行命令安装）
- 转换耗时约 3-10 秒，可用任务队列异步处理，不影响体验

---

## 4. 前端架构

### 4.1 目录结构

```
src/
├── pages/
│   ├── index/              # 首页（工具箱入口）
│   ├── tool/               # 通用功能页（动态路由，承载各功能）
│   │   ├── index.vue       # 功能页面壳
│   │   ├── components/     # 各功能组件
│   │   │   ├── PdfToWord.vue
│   │   │   ├── PdfMerge.vue
│   │   │   ├── PdfSplit.vue
│   │   │   ├── ImgToPdf.vue
│   │   │   └── PdfCompress.vue
│   │   └── result.vue      # 处理结果/下载页
│   └── history/            # 处理历史
├── components/
│   ├── AdWrapper.vue       # 激励视频广告封装
│   ├── FileUploader.vue    # 文件上传组件
│   ├── FilePreview.vue     # 文件预览（PDF缩略图）
│   ├── InterstitialAd.vue  # 插屏广告封装
│   └── NavBar.vue          # 自定义导航栏
├── utils/
│   ├── ad.js               # 广告 SDK 统一封装
│   ├── upload.js           # 文件上传（wx.uploadFile 封装）
│   ├── api.js              # 后端 API 请求封装
│   └── storage.js          # 本地存储工具
├── stores/
│   ├── ad.js               # 广告状态管理（频次控制等）
│   └── history.js          # 处理历史记录
├── static/                 # 静态资源
└── App.vue
```

### 4.2 页面路由

| 路径 | 页面 | 说明 |
|------|------|------|
| `/pages/index/index` | 首页 | 功能列表 + Banner广告 |
| `/pages/tool/index?type=pdf2word` | 功能页 | 动态渲染对应功能组件 |
| `/pages/tool/result?id=xxx` | 结果页 | 预览 + 激励视频 → 下载 |
| `/pages/history/index` | 处理历史 | 最近处理列表 |

### 4.3 首页功能卡片布局

```
┌────────────────────────────────────┐
│         PDF 工具箱                  │
│   免费好用，看广告即可下载           │
├────────────┬───────────┬───────────┤
│  📄→📝     │  📄+📄    │  ✂️       │
│ PDF转Word  │ PDF合并   │ PDF拆分   │
│ 最受欢迎    │ 多文件合并 │ 提取页面   │
├────────────┼───────────┼───────────┤
│  🖼️→📄    │  📦       │           │
│ 图片转PDF  │ PDF压缩   │           │
│ 拍照合成    │ 减小体积   │           │
└────────────┴───────────┴───────────┘
         [Banner 广告位]
```

---

## 5. 后端架构

### 5.1 目录结构

```
server/
├── src/
│   ├── index.js             # 服务入口
│   ├── routes/
│   │   ├── upload.js        # 文件上传
│   │   ├── task.js          # 任务状态查询
│   │   └── download.js      # 文件下载
│   ├── services/
│   │   ├── pdfToWord.js     # PDF→Word 转换
│   │   ├── pdfMerge.js      # PDF 合并
│   │   ├── pdfSplit.js      # PDF 拆分
│   │   ├── imgToPdf.js      # 图片→PDF
│   │   └── pdfCompress.js   # PDF 压缩
│   ├── workers/
│   │   └── processor.js     # BullMQ Worker 处理任务
│   ├── queue/
│   │   └── index.js         # 任务队列配置
│   ├── utils/
│   │   ├── fileManager.js   # 文件管理（上传/清理）
│   │   └── cos.js           # 腾讯云 COS 操作
│   └── config/
│       └── index.js         # 配置文件
├── uploads/                 # 临时上传目录（自动清理）
├── outputs/                 # 处理输出目录（自动清理）
├── package.json
└── Dockerfile               # 容器化部署
```

### 5.2 API 设计

| 方法 | 路径 | 描述 | 
|------|------|------|
| POST | `/api/upload` | 上传文件，返回 `fileId` |
| POST | `/api/task/create` | 创建处理任务，返回 `taskId` |
| GET | `/api/task/:taskId` | 查询任务状态和进度 |
| GET | `/api/download/:fileId` | 下载处理后的文件 |
| DELETE | `/api/file/:fileId` | 删除文件（用户主动清理） |

#### POST /api/upload
```
Request: multipart/form-data { file }
Response: { code: 0, data: { fileId: "abc123", filename: "xxx.pdf", size: 1024000 } }
```

#### POST /api/task/create
```
Request: { type: "pdf2word", files: ["fileId1"], options: { pages: "1-3" } }
Response: { code: 0, data: { taskId: "task_001" } }
```

#### GET /api/task/:taskId
```
Response: {
  code: 0,
  data: {
    status: "processing",  // pending | processing | completed | failed
    progress: 45,           // 0-100
    outputFileId: null,     // 完成后返回
    error: null
  }
}
```

#### GET /api/download/:fileId
```
Response: 文件流 (Content-Disposition: attachment)
```

### 5.3 任务队列设计

```
用户上传文件 → 创建任务(入库) → 推入 BullMQ 队列 → Worker 消费处理
                                                        │
                                            ┌───────────┴───────────┐
                                            │  根据 type 调用对应     │
                                            │  Service 处理          │
                                            │  pdfToWord / merge ... │
                                            └───────────────────────┘
                                                        │
                                            更新任务状态 + 输出文件ID
```

- **Redis** 存储任务进度（`task:{taskId}:progress`）
- 前端每 1 秒轮询 `/api/task/:taskId` 获取进度
- 处理完成后前端展示下载页面

---

## 6. 广告变现设计

### 6.1 广告触发点

```
用户旅程                      广告类型
─────────                    ────────
打开小程序                    → 插屏广告（冷启动，每60s最多1次）
浏览首页                      → Banner 广告（底部常驻）
选择功能 → 上传文件            → 无广告（保证核心体验）
等待处理中                    → 无广告
处理完成 → 预览结果            → 无广告
点击「下载文件」               → 🎯 激励视频（核心变现点）
  ├─ 看完视频                  → 开始下载
  └─ 中途关闭                  → 提示"看完才能下载"，不下载
切换其他功能                   → 插屏广告（距上次≥60s）
```

### 6.2 收益模型

```
收益估算（日活1000）：

人均使用功能数：3次
激励视频完成率：50%
激励视频eCPM：40元（微信激励视频eCPM较高）

日激励视频次数 = 1000 × 3 × 50% = 1500次
日激励视频收入 = 1500 / 1000 × 40 = 60元

插屏广告日收入 ≈ 15元
Banner广告日收入 ≈ 10元
──────────────────
日收入 ≈ 85元
月收入 ≈ 2550元
```

### 6.3 广告 SDK 封装设计

```javascript
// utils/ad.js
class AdManager {
  constructor() {
    this.rewardedVideoAd = null       // 激励视频实例
    this.interstitialAd = null       // 插屏广告实例
    this.lastInterstitialTime = 0    // 上次插屏时间
    this.interstitialMinInterval = 60 * 1000  // 最小间隔60s
  }

  // 初始化激励视频
  initRewardedVideo(adUnitId) { ... }
  
  // 展示激励视频，返回 Promise<boolean>（用户是否看完）
  showRewardedVideo() { ... }

  // 智能展示插屏（自动检查频次限制）
  showInterstitial(adUnitId) { ... }
  
  // 销毁广告实例
  destroy() { ... }
}
```

---

## 7. 核心用户流程

### 7.1 PDF 转 Word（主流程 - 最常用功能）

```
1. 用户点击首页「PDF转Word」
2. 进入功能页，点击「选择文件」
3. 调用 wx.chooseMessageFile 选择聊天记录中的 PDF
4. 展示文件信息（文件名、大小）
5. 点击「开始转换」
   → wx.uploadFile 上传到后端 /api/upload
   → 拿到 fileId，调 /api/task/create 
   → 拿到 taskId，开始每1秒轮询 /api/task/:taskId
6. 展示进度条（轮询更新）
7. 处理完成 → 跳转结果页
8. 结果页展示：
   - 原文件信息
   - 处理后的文件名 + 大小
   - 「看广告下载」按钮（主按钮，突出样式）
9. 用户点击「看广告下载」
   → 播放激励视频（15-30s）
   → 看完 → 调 wx.downloadFile 下载文件
   → 引导保存到手机 / 分享给好友
   或 → 中途关闭 → 提示"看完才能下载"，不触发下载
```

### 7.2 PDF 合并流程

```
1. 进入功能页，点击「选择多个文件」
2. 多文件选择（wx.chooseMessageFile 的 count 参数）
3. 展示选中文件列表，支持拖拽排序
4. 点击「开始合并」→ 上传所有文件 → 创建任务 → 轮询
5. 结果页 → 看广告下载合并后的PDF
```

### 7.3 PDF 拆分流程

```
1. 选择 PDF 文件 → 上传
2. 展示页面缩略图 → 用户选择要提取的页码范围（如 1-3, 5, 7-10）
3. 点击「开始拆分」→ 创建任务 → 轮询
4. 结果页 → 如果是单页直接下载，多页提供压缩包
```

### 7.4 图片转 PDF 流程

```
1. 选择多张图片（wx.chooseImage）
2. 展示图片列表，支持排序和删除
3. 选择纸张大小（A4 / Letter）
4. 点击「生成PDF」→ 上传图片 → 创建任务
5. 结果页 → 看广告下载
```

### 7.5 PDF 压缩流程

```
1. 选择 PDF 文件 → 上传
2. 选择压缩等级（轻度 / 中度 / 重度）
3. 展示预估压缩后大小
4. 点击「开始压缩」→ 创建任务 → 轮询
5. 结果页展示压缩前后对比 → 看广告下载
```

---

## 8. 数据库设计

使用 SQLite（开发阶段）或 MySQL（生产环境）。

### 核心表

```sql
-- 文件表
CREATE TABLE files (
  id VARCHAR(32) PRIMARY KEY,
  original_name VARCHAR(255) NOT NULL,
  stored_path VARCHAR(500) NOT NULL,
  mime_type VARCHAR(50),
  size BIGINT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  expires_at DATETIME  -- 7天后过期自动清理
);

-- 任务表
CREATE TABLE tasks (
  id VARCHAR(32) PRIMARY KEY,
  type VARCHAR(20) NOT NULL,        -- pdf2word, merge, split, img2pdf, compress
  status VARCHAR(20) DEFAULT 'pending',  -- pending, processing, completed, failed
  input_file_ids TEXT,              -- JSON数组: ["id1", "id2"]
  output_file_id VARCHAR(32),       -- 关联 files 表
  options TEXT,                     -- JSON: { pages: "1-3", quality: 80 }
  progress INT DEFAULT 0,
  error_msg TEXT,
  user_openid VARCHAR(64),          -- 微信 openid（个人小程序可暂不获取）
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

> 个人小程序无法获取 openid（需要企业认证），初期可以用 `wx.getStorageSync` 生成设备标识替代。

---

## 9. 部署方案

### 9.1 最低成本方案

| 资源 | 规格 | 预估月费 |
|------|------|----------|
| 腾讯云轻量应用服务器 | 2核4G，80G SSD，6Mbps | ¥68 |
| 腾讯云 COS 对象存储 | 50G 存储 + CDN流量 | ¥5-10 |
| 域名（需备案） | .cn / .com | ¥10/月均摊 |
| Redis | 同服务器自建 | ¥0 |
| SSL证书 | 腾讯云免费证书 | ¥0 |
| **合计** | | **≈ ¥85/月** |

### 9.2 服务器环境安装

```bash
# 安装系统依赖
sudo apt update
sudo apt install -y libreoffice ghostscript redis-server nodejs npm

# 全局安装进程管理
npm install -g pm2
```

### 9.3 服务启动

```bash
# 启动 Redis
sudo systemctl start redis-server

# 启动后端 API 服务
pm2 start server/src/index.js --name pdf-api

# 启动任务处理 Worker
pm2 start server/src/workers/processor.js --name pdf-worker

# 设置开机自启
pm2 save && pm2 startup
```

---

## 10. 文件生命周期管理

```
┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐
│ 用户上传  │ → │ 存到服务器 │ → │ 处理后   │ → │ 输出文件  │
│ PDF文件   │    │ uploads/  │    │ 生成结果 │    │ 存 COS   │
└──────────┘    └──────────┘    └──────────┘    └──────────┘
                                                     │
                                              用户下载后保留7天
                                                     │
                                              定时任务每天凌晨3:00
                                              清理过期文件 + 数据库记录
```

- 上传的原始文件 → 处理完成后**立即删除**
- 处理后的输出文件 → **7天**后自动清理
- 数据库处理记录 → 7天后标记为已过期

---

## 11. 开发排期

| 阶段 | 内容 | 预估工时 |
|------|------|----------|
| Day 1 | uni-app 项目初始化，首页 UI，路由搭建 | 4h |
| Day 2 | 广告 SDK 封装（激励视频 + 插屏 + Banner） | 3h |
| Day 3 | 后端框架搭建，文件上传 API，PDF合并/拆分(pdf-lib) | 5h |
| Day 4 | PDF 转 Word（LibreOffice），图片转 PDF | 4h |
| Day 5 | 任务队列 + 进度轮询，结果/下载页面 | 4h |
| Day 6 | 处理历史，文件预览，前后端联调 | 4h |
| Day 7 | 服务器部署，真机测试，提审 | 4h |
| **合计** | | **≈ 28h** |

---

## 12. 风险与应对

| 风险 | 概率 | 应对措施 |
|------|------|----------|
| LibreOffice 大文件转换超时 | 中 | 限制单文件≤50MB，设置120s超时，失败自动重试1次 |
| 微信审核被拒 | 中 | 首次提审不带广告功能，审核通过后再接入流量主 |
| 服务器并发压力 | 低 | 任务队列自动排队，Worker并发数=CPU核心数 |
| PDF→Word 格式错乱 | 高 | 页面前置提示"复杂排版可能有偏差"，管理用户预期 |
| 用户上传敏感/违规文件 | 低 | 7天自动清理，隐私政策明确说明，加违规举报入口 |
| 竞品同质化 | 中 | 持续优化体验，增加独特功能（如PDF页面可视化预览） |

---

## 13. 验证方案

### 13.1 本地开发验证
1. 启动后端 `npm run dev`
2. uni-app dev 编译运行
3. 微信开发者工具打开项目，扫码预览

### 13.2 功能验证
1. **上传测试**：选择聊天记录中的 PDF → 上传成功 → fileId 返回
2. **转换测试**：PDF → Word → 下载 .docx → WPS/Word 打开确认内容正确
3. **合并测试**：选3个PDF → 合并 → 下载确认页数=原文件页数之和
4. **拆分测试**：选 PDF → 指定3-5页 → 下载确认只有指定页面
5. **图片转PDF**：选5张图 → 生成PDF → 确认排列正确
6. **压缩测试**：10MB PDF → 压缩 → 确认体积变小且可打开

### 13.3 广告验证（真机）
1. 点击下载按钮 → 激励视频正常播放
2. 完整观看后 → 触发文件下载
3. 中途关闭视频 → 不下载，弹出提示
4. 插屏广告 → 距离上次展示≥60s才再次出现
5. Banner广告 → 首页底部常驻展示

### 13.4 异常验证
1. 传非PDF文件 → 前端格式校验拦截 + 后端二次校验
2. 网络断开时操作 → 友好错误提示
3. 传超大文件(>50MB) → 提示文件过大
4. 服务器处理失败 → 提示重试，不扣广告次数

---

## 14. 后续扩展方向

- **多端适配**：uni-app 一键发布到支付宝小程序、百度小程序、H5
- **增值功能**：PDF 编辑、PDF 签名、OCR 文字识别、PDF 转图片
- **企业版**：去广告 + 批量处理 + API 接口（面向B端付费）

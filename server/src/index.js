/**
 * PDF 工具箱 - 后端服务入口
 *
 * 启动: node src/index.js
 * 端口: 3000 (可通过 PORT 环境变量修改)
 */

const express = require('express')
const cors = require('cors')
const config = require('./config')
const { scheduleCleanup } = require('./utils/fileManager')

// 路由
const uploadRoutes = require('./routes/upload')
const taskRoutes = require('./routes/task')
const downloadRoutes = require('./routes/download')

const app = express()

// 中间件
app.use(cors())
app.use(express.json({ limit: '1mb' }))

// 健康检查
app.get('/api/health', (req, res) => {
  res.json({ code: 0, data: { status: 'ok', time: new Date().toISOString() } })
})

// 注册路由
app.use('/api/upload', uploadRoutes)
app.use('/api/task', taskRoutes)
app.use('/api/download', downloadRoutes)
app.use('/api/file', downloadRoutes) // DELETE /api/file/:fileId

// 404
app.use((req, res) => {
  res.status(404).json({ code: -1, msg: '接口不存在' })
})

// 全局错误处理
app.use((err, req, res, next) => {
  console.error('[Server] 未捕获错误:', err)
  res.status(500).json({ code: -1, msg: '服务器内部错误' })
})

// 启动服务
app.listen(config.port, config.host, () => {
  console.log(`[Server] PDF工具箱后端已启动: http://${config.host}:${config.port}`)
  console.log(`[Server] Redis: ${config.redis.host}:${config.redis.port}`)

  // 启动定时清理
  scheduleCleanup()
  console.log('[Server] 文件自动清理已调度（每天凌晨3:00）')
})

module.exports = app

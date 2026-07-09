/**
 * 服务配置
 */

module.exports = {
  // 服务器
  port: process.env.PORT || 3000,
  host: process.env.HOST || '0.0.0.0',

  // Redis（BullMQ 依赖）
  redis: {
    host: process.env.REDIS_HOST || '127.0.0.1',
    port: parseInt(process.env.REDIS_PORT || '6379'),
    password: process.env.REDIS_PASSWORD || undefined
  },

  // 文件
  uploadDir: process.env.UPLOAD_DIR || 'uploads',
  outputDir: process.env.OUTPUT_DIR || 'outputs',
  maxFileSize: 50 * 1024 * 1024, // 50MB
  fileExpireDays: 7,              // 文件保留天数

  // PDF 处理
  workerConcurrency: parseInt(process.env.WORKER_CONCURRENCY || '2'),

  // 可处理的 MIME 类型
  allowedMimeTypes: [
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/bmp'
  ]
}

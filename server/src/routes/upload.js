/**
 * 文件上传路由
 * POST /api/upload
 */

const express = require('express')
const multer = require('multer')
const path = require('path')
const config = require('../config')
const { saveUploadedFile } = require('../utils/fileManager')

const router = express.Router()

// multer 配置：接收单文件，限制大小
const upload = multer({
  dest: path.resolve(config.uploadDir, 'temp'),
  limits: { fileSize: config.maxFileSize },
  fileFilter(req, file, cb) {
    // 校验 MIME 类型
    const allowed = config.allowedMimeTypes
    if (allowed.includes(file.mimetype)) {
      cb(null, true)
    } else {
      cb(new Error(`不支持的文件类型: ${file.mimetype}`))
    }
  }
})

// POST /api/upload
router.post('/', upload.single('file'), (req, res) => {
  try {
    if (!req.file) {
      return res.json({ code: -1, msg: '请选择文件' })
    }

    const result = saveUploadedFile(req.file)

    res.json({
      code: 0,
      data: {
        fileId: result.fileId,
        filename: result.filename,
        size: result.size
      }
    })
  } catch (err) {
    console.error('[Upload] 上传失败:', err.message)
    res.json({ code: -1, msg: err.message || '上传失败' })
  }
})

// 错误处理
router.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.json({ code: -1, msg: '文件大小不能超过50MB' })
    }
    return res.json({ code: -1, msg: `上传错误: ${err.message}` })
  }
  res.json({ code: -1, msg: err.message || '上传失败' })
})

module.exports = router

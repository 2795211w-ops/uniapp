/**
 * 文件下载路由
 * GET /api/download/:fileId
 * DELETE /api/file/:fileId
 */

const express = require('express')
const path = require('path')
const { getFile, deleteFile } = require('../utils/fileManager')

const router = express.Router()

// GET /api/download/:fileId
router.get('/:fileId', (req, res) => {
  try {
    const file = getFile(req.params.fileId)
    if (!file) {
      return res.status(404).json({ code: -1, msg: '文件不存在或已过期' })
    }

    // 设置下载响应头
    const filename = encodeURIComponent(file.original_name)
    res.setHeader('Content-Type', file.mime_type || 'application/octet-stream')
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${filename}`)

    res.sendFile(path.resolve(file.stored_path))
  } catch (err) {
    console.error('[Download] 下载失败:', err.message)
    res.status(500).json({ code: -1, msg: '下载失败' })
  }
})

// DELETE /api/file/:fileId
router.delete('/:fileId', (req, res) => {
  try {
    deleteFile(req.params.fileId)
    res.json({ code: 0, msg: '已删除' })
  } catch (err) {
    res.json({ code: -1, msg: '删除失败' })
  }
})

module.exports = router

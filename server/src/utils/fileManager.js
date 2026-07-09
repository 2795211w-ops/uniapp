/**
 * 文件管理工具
 * - 保存上传文件
 * - 清理过期文件
 * - 管理输出文件
 */

const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const config = require('../config')
const { stmts } = require('./db')

/** 生成唯一文件ID */
function generateFileId() {
  return crypto.randomBytes(12).toString('hex')
}

/** 确保目录存在 */
function ensureDir(dir) {
  const fullDir = path.resolve(dir)
  if (!fs.existsSync(fullDir)) {
    fs.mkdirSync(fullDir, { recursive: true })
  }
  return fullDir
}

/**
 * 保存上传的文件
 * @param {object} file - multer 解析的文件对象
 * @returns {object} { fileId, filename, size }
 */
function saveUploadedFile(file) {
  const fileId = generateFileId()
  const ext = path.extname(file.originalname) || '.bin'
  const storedName = fileId + ext

  const uploadDir = ensureDir(config.uploadDir)
  const destPath = path.join(uploadDir, storedName)

  // 移动文件到存储目录
  fs.copyFileSync(file.path, destPath)

  // 写入数据库
  stmts.insertFile.run({
    id: fileId,
    original_name: file.originalname,
    stored_path: destPath,
    mime_type: file.mimetype || 'application/octet-stream',
    size: file.size
  })

  // 删除 multer 临时文件
  try { fs.unlinkSync(file.path) } catch (e) { /* 忽略 */ }

  return {
    fileId,
    filename: file.originalname,
    size: file.size
  }
}

/**
 * 获取文件信息
 * @returns {object|null}
 */
function getFile(fileId) {
  return stmts.getFile.get(fileId) || null
}

/**
 * 删除文件（同时删除物理文件）
 */
function deleteFile(fileId) {
  const file = stmts.getFile.get(fileId)
  if (file) {
    try { fs.unlinkSync(file.stored_path) } catch (e) { /* 忽略 */ }
    stmts.deleteFile.run(fileId)
  }
}

/**
 * 保存处理后的输出文件
 * @param {Buffer} buffer - 文件内容
 * @param {string} filename - 输出文件名
 * @returns {object} { fileId, filename }
 */
function saveOutputFile(buffer, filename) {
  const fileId = generateFileId()
  const ext = path.extname(filename) || '.pdf'
  const storedName = fileId + ext

  const outputDir = ensureDir(config.outputDir)
  const destPath = path.join(outputDir, storedName)

  fs.writeFileSync(destPath, buffer)

  stmts.insertFile.run({
    id: fileId,
    original_name: filename,
    stored_path: destPath,
    mime_type: 'application/pdf',
    size: buffer.length
  })

  return { fileId, filename }
}

/**
 * 定时清理过期文件
 */
function cleanExpiredFiles() {
  const files = stmts.cleanExpiredFiles.all()
  for (const file of files || []) {
    try { fs.unlinkSync(file.stored_path) } catch (e) { /* 忽略 */ }
  }
  stmts.cleanExpiredFiles.run()
  stmts.cleanOldTasks.run()
}

// 每天凌晨 3 点执行清理
function scheduleCleanup() {
  const now = new Date()
  const next = new Date(now)
  next.setDate(next.getDate() + 1)
  next.setHours(3, 0, 0, 0)
  const delay = next.getTime() - now.getTime()

  setTimeout(() => {
    cleanExpiredFiles()
    scheduleCleanup() // 递归调度下一天
  }, delay)
}

module.exports = {
  generateFileId,
  ensureDir,
  saveUploadedFile,
  getFile,
  deleteFile,
  saveOutputFile,
  cleanExpiredFiles,
  scheduleCleanup
}

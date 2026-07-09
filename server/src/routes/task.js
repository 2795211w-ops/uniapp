/**
 * 任务路由
 * POST /api/task/create   - 创建任务
 * GET  /api/task/:taskId  - 查询任务状态
 */

const express = require('express')
const { v4: uuidv4 } = require('uuid')
const { stmts } = require('../utils/db')
const { addTask } = require('../queue')

const router = express.Router()

// 有效的任务类型
const VALID_TYPES = ['merge', 'split', 'img2pdf']

// POST /api/task/create
router.post('/create', async (req, res) => {
  try {
    const { type, files, options } = req.body

    // 参数校验
    if (!type || !VALID_TYPES.includes(type)) {
      return res.json({ code: -1, msg: `无效的任务类型，支持: ${VALID_TYPES.join(', ')}` })
    }
    if (!files || !Array.isArray(files) || files.length === 0) {
      return res.json({ code: -1, msg: '请提供文件ID列表' })
    }

    // 各类型文件数量限制
    if (type === 'split' && files.length > 1) {
      return res.json({ code: -1, msg: '拆分功能只需一个文件' })
    }

    const taskId = uuidv4()

    // 创建数据库记录
    stmts.insertTask.run({
      id: taskId,
      type,
      input_file_ids: JSON.stringify(files),
      options: options ? JSON.stringify(options) : null
    })

    // 推入任务队列
    await addTask(type, { taskId, type, inputFileIds: files, options })

    res.json({
      code: 0,
      data: { taskId }
    })
  } catch (err) {
    console.error('[Task] 创建任务失败:', err.message)
    res.json({ code: -1, msg: '创建任务失败，请重试' })
  }
})

// GET /api/task/:taskId
router.get('/:taskId', (req, res) => {
  try {
    const task = stmts.getTask.get(req.params.taskId)
    if (!task) {
      return res.json({ code: -1, msg: '任务不存在' })
    }

    // 获取输出文件信息
    let outputFileName = null
    if (task.output_file_id) {
      const outputFile = stmts.getFile.get(task.output_file_id)
      if (outputFile) {
        outputFileName = outputFile.original_name
      }
    }

    res.json({
      code: 0,
      data: {
        taskId: task.id,
        type: task.type,
        status: task.status,
        progress: task.progress,
        outputFileId: task.output_file_id,
        outputFileName,
        error: task.error_msg
      }
    })
  } catch (err) {
    console.error('[Task] 查询失败:', err.message)
    res.json({ code: -1, msg: '查询失败' })
  }
})

module.exports = router

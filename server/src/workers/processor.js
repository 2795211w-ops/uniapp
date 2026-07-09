/**
 * 任务处理器 Worker
 * 从 BullMQ 队列消费任务，调用对应的 PDF 处理服务
 *
 * 启动方式：node src/workers/processor.js
 */

const { Worker } = require('bullmq')
const path = require('path')
const config = require('../config')
const { stmts } = require('../utils/db')
const { getFile, deleteFile, saveOutputFile } = require('../utils/fileManager')
const { mergePDFs } = require('../services/pdfMerge')
const { splitPDF } = require('../services/pdfSplit')
const { imagesToPDF } = require('../services/imgToPdf')

console.log('[Worker] 启动 PDF 处理 Worker...')

const worker = new Worker('pdf-processing', async (job) => {
  const { taskId, type, inputFileIds, options } = job.data

  console.log(`[Worker] 开始处理任务 ${taskId}, 类型: ${type}`)

  // 更新状态
  stmts.updateTask.run({
    id: taskId,
    status: 'processing',
    output_file_id: null,
    progress: 10,
    error_msg: null
  })

  try {
    // 获取输入文件路径
    const filePaths = inputFileIds.map(id => {
      const file = getFile(id)
      if (!file) throw new Error(`文件 ${id} 不存在`)
      return file.stored_path
    })

    let resultBuffer
    let outputFilename

    // 根据类型分发处理
    switch (type) {
      case 'merge': {
        stmts.updateTask.run({
          id: taskId, status: 'processing', output_file_id: null,
          progress: 30, error_msg: null
        })
        resultBuffer = await mergePDFs(filePaths)
        outputFilename = `合并结果_${Date.now()}.pdf`
        break
      }

      case 'split': {
        stmts.updateTask.run({
          id: taskId, status: 'processing', output_file_id: null,
          progress: 30, error_msg: null
        })
        // pages 可选；不传则提取全部页面
        const pages = options?.pages || null
        resultBuffer = await splitPDF(filePaths[0], pages)
        outputFilename = `拆分结果_${Date.now()}.pdf`
        break
      }

      case 'img2pdf': {
        stmts.updateTask.run({
          id: taskId, status: 'processing', output_file_id: null,
          progress: 30, error_msg: null
        })
        resultBuffer = await imagesToPDF(filePaths, options)
        outputFilename = `图片转PDF_${Date.now()}.pdf`
        break
      }

      default:
        throw new Error(`不支持的任务类型: ${type}`)
    }

    // 保存输出文件
    stmts.updateTask.run({
      id: taskId, status: 'processing', output_file_id: null,
      progress: 90, error_msg: null
    })

    const output = saveOutputFile(resultBuffer, outputFilename)

    // 更新任务为完成
    stmts.updateTask.run({
      id: taskId,
      status: 'completed',
      output_file_id: output.fileId,
      progress: 100,
      error_msg: null
    })

    // 清理输入文件（处理后不再需要原始文件）
    for (const id of inputFileIds) {
      deleteFile(id)
    }

    console.log(`[Worker] 任务 ${taskId} 完成, 输出文件: ${output.fileId}`)
    return { success: true, outputFileId: output.fileId }

  } catch (err) {
    console.error(`[Worker] 任务 ${taskId} 失败:`, err.message)

    stmts.updateTask.run({
      id: taskId,
      status: 'failed',
      output_file_id: null,
      progress: 0,
      error_msg: err.message
    })

    throw err // 让 BullMQ 处理重试
  }
}, {
  connection: config.redis,
  concurrency: config.workerConcurrency
})

// 监听事件
worker.on('completed', (job) => {
  console.log(`[Worker] 任务 ${job.id} 完成`)
})

worker.on('failed', (job, err) => {
  console.error(`[Worker] 任务 ${job?.id} 失败:`, err.message)
})

worker.on('error', (err) => {
  console.error('[Worker] 错误:', err.message)
})

console.log(`[Worker] Worker 已启动，并发数: ${config.workerConcurrency}`)
console.log('[Worker] 等待任务...')

// 优雅退出
process.on('SIGTERM', async () => {
  console.log('[Worker] 收到 SIGTERM，正在关闭...')
  await worker.close()
  process.exit(0)
})

process.on('SIGINT', async () => {
  console.log('[Worker] 收到 SIGINT，正在关闭...')
  await worker.close()
  process.exit(0)
})

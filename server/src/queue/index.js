/**
 * BullMQ 任务队列配置
 */

const { Queue } = require('bullmq')
const config = require('../config')

// 创建队列
const pdfQueue = new Queue('pdf-processing', {
  connection: config.redis,
  defaultJobOptions: {
    attempts: 2,              // 失败重试1次
    backoff: { type: 'fixed', delay: 3000 },
    removeOnComplete: { age: 3600 * 24 },  // 完成24h后删除
    removeOnFail: { age: 3600 * 24 * 7 }   // 失败7天后删除
  }
})

/**
 * 向队列添加任务
 * @param {string} type - 任务类型: merge | split | img2pdf
 * @param {object} data - 任务数据
 * @returns {Promise<object>} job 对象
 */
async function addTask(type, data) {
  const job = await pdfQueue.add(type, data, {
    jobId: data.taskId // 用 taskId 作为 jobId，方便追踪
  })
  return job
}

module.exports = { pdfQueue, addTask }

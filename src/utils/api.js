/**
 * API 请求封装
 * 统一管理后端接口调用
 */

import config from '@/config.js'

const BASE_URL = config.apiBaseUrl

/**
 * 通用请求方法
 */
function request(method, path, data = {}) {
  return new Promise((resolve, reject) => {
    uni.request({
      url: BASE_URL + path,
      method,
      data,
      timeout: 30000,
      success(res) {
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data.data)
        } else {
          reject(res.data)
        }
      },
      fail(err) {
        reject({ code: -1, msg: '网络异常，请检查网络后重试', err })
      }
    })
  })
}

/**
 * 轮询任务进度
 * 返回 { promise, cancel } — cancel() 可安全终止轮询，防止页面销毁后继续回调
 *
 * @param {string} taskId
 * @param {object} options - { interval: 轮询间隔ms, onProgress: 进度回调, onComplete: 完成回调 }
 * @returns {{ promise: Promise, cancel: Function }}
 */
export function pollTask(taskId, options = {}) {
  const { interval = 1000, onProgress, onComplete } = options
  let timer = null
  let cancelled = false

  const promise = new Promise((resolve, reject) => {
    timer = setInterval(async () => {
      if (cancelled) return

      try {
        const data = await getTaskStatus(taskId)
        if (cancelled) return

        onProgress && onProgress(data)

        if (data.status === 'completed') {
          clearInterval(timer)
          onComplete && onComplete(data)
          resolve(data)
        } else if (data.status === 'failed') {
          clearInterval(timer)
          reject(data)
        }
      } catch (err) {
        if (!cancelled) {
          clearInterval(timer)
          reject(err)
        }
      }
    }, interval)
  })

  return {
    promise,
    cancel: () => {
      cancelled = true
      if (timer) {
        clearInterval(timer)
        timer = null
      }
    }
  }
}

// ============ API 方法 ============

/** 上传文件 */
export function uploadFile(filePath) {
  return new Promise((resolve, reject) => {
    uni.uploadFile({
      url: BASE_URL + '/upload',
      filePath,
      name: 'file',
      timeout: 60000,
      success(res) {
        try {
          const data = JSON.parse(res.data)
          if (data.code === 0) {
            resolve(data.data)
          } else {
            reject(data)
          }
        } catch (e) {
          reject({ code: -1, msg: '解析响应失败' })
        }
      },
      fail(err) {
        reject({ code: -1, msg: '上传失败，请重试', err })
      }
    })
  })
}

/** 创建处理任务 */
export function createTask(type, fileIds, options = {}) {
  return request('POST', '/task/create', { type, files: fileIds, options })
}

/** 查询任务状态 */
export function getTaskStatus(taskId) {
  return request('GET', `/task/${taskId}`)
}

/** 获取下载地址 */
export function getDownloadUrl(fileId) {
  return BASE_URL + `/download/${fileId}`
}

/** 删除文件 */
export function deleteFile(fileId) {
  return request('DELETE', `/file/${fileId}`)
}

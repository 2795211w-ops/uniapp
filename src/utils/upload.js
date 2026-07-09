/**
 * 文件选择与上传工具
 */

/** 允许的文件类型 */
const ALLOWED_EXTENSIONS = ['pdf']
const ALLOWED_IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'bmp']

/** 最大文件大小 50MB */
const MAX_FILE_SIZE = 50 * 1024 * 1024

/**
 * 选择聊天记录中的 PDF 文件
 * @param {number} count - 可选文件数量，默认1
 * @returns {Promise<Array>} 选中的文件信息数组
 */
export function choosePdfFile(count = 1) {
  return new Promise((resolve, reject) => {
    wx.chooseMessageFile({
      count,
      type: 'file',
      extension: ALLOWED_EXTENSIONS,
      success(res) {
        const files = res.tempFiles.filter(f => {
          // 校验扩展名
          const ext = f.name.split('.').pop().toLowerCase()
          if (!ALLOWED_EXTENSIONS.includes(ext)) {
            uni.showToast({ title: `${f.name} 不是PDF文件`, icon: 'none' })
            return false
          }
          // 校验大小
          if (f.size > MAX_FILE_SIZE) {
            uni.showToast({ title: `${f.name} 超过50MB限制`, icon: 'none' })
            return false
          }
          return true
        })
        if (files.length === 0) {
          reject({ msg: '未选择有效文件' })
          return
        }
        resolve(files)
      },
      fail(err) {
        if (err.errMsg.includes('cancel')) {
          reject({ msg: '取消选择', cancelled: true })
        } else {
          reject({ msg: '选择文件失败', err })
        }
      }
    })
  })
}

/**
 * 选择多张图片（图片转PDF用）
 * @param {number} count - 可选图片数量，默认9
 * @returns {Promise<Array>}
 */
export function chooseImages(count = 9) {
  return new Promise((resolve, reject) => {
    wx.chooseImage({
      count,
      sizeType: ['original', 'compressed'],
      sourceType: ['album', 'camera'],
      success(res) {
        const files = res.tempFiles.map((f, i) => ({
          ...f,
          name: `image_${i + 1}.${f.path.split('.').pop() || 'jpg'}`
        }))
        resolve(files)
      },
      fail(err) {
        if (err.errMsg.includes('cancel')) {
          reject({ msg: '取消选择', cancelled: true })
        } else {
          reject({ msg: '选择图片失败', err })
        }
      }
    })
  })
}

/**
 * 格式化文件大小显示
 * @param {number} bytes
 * @returns {string}
 */
export function formatFileSize(bytes) {
  if (bytes < 1024) return bytes + 'B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + 'KB'
  return (bytes / (1024 * 1024)).toFixed(1) + 'MB'
}

/**
 * 图片转 PDF 服务
 * 将多张图片按顺序合成为一个 PDF 文件
 */

const { PDFDocument, PageSizes } = require('pdf-lib')
const fs = require('fs')
const path = require('path')

/** 支持的图片格式及其 MIME 类型 */
const IMAGE_FORMATS = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.bmp': 'image/bmp'
}

/**
 * 图片转 PDF
 * @param {string[]} imagePaths - 图片文件路径数组
 * @param {object} options - { pageSize: 'A4'|'Letter' }
 * @returns {Promise<Buffer>} PDF Buffer
 */
async function imagesToPDF(imagePaths, options = {}) {
  const { pageSize = 'A4' } = options
  const doc = await PDFDocument.create()

  // 默认 A4 尺寸
  const pageDims = PageSizes.A4

  for (const imgPath of imagePaths) {
    const ext = path.extname(imgPath).toLowerCase()
    const format = IMAGE_FORMATS[ext]

    if (!format) {
      console.warn(`[imgToPdf] 不支持的图片格式: ${imgPath}`)
      continue
    }

    const imgBytes = fs.readFileSync(imgPath)

    let image
    if (format === 'image/jpeg') {
      image = await doc.embedJpg(imgBytes)
    } else {
      image = await doc.embedPng(imgBytes)
    }

    // 计算图片在 A4 页面内的适配尺寸（保持宽高比，留边距）
    const margin = 40
    const maxWidth = pageDims[0] - margin * 2
    const maxHeight = pageDims[1] - margin * 2

    const imgRatio = image.width / image.height
    const pageRatio = maxWidth / maxHeight

    let drawWidth, drawHeight
    if (imgRatio > pageRatio) {
      drawWidth = maxWidth
      drawHeight = maxWidth / imgRatio
    } else {
      drawHeight = maxHeight
      drawWidth = maxHeight * imgRatio
    }

    const x = (pageDims[0] - drawWidth) / 2
    const y = (pageDims[1] - drawHeight) / 2

    const page = doc.addPage(pageDims)
    page.drawImage(image, { x, y, width: drawWidth, height: drawHeight })
  }

  const pdfBytes = await doc.save()
  return Buffer.from(pdfBytes)
}

module.exports = { imagesToPDF }

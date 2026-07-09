/**
 * PDF 拆分服务
 * 提取指定页面生成新 PDF
 */

const { PDFDocument } = require('pdf-lib')
const fs = require('fs')

/**
 * 拆分 PDF（提取指定页面）
 * @param {string} filePath - PDF 文件路径
 * @param {string|number[]} pages - 页码范围，如 "1-3,5,7-10" 或 [1,2,3,5,7,8,9,10]
 * @returns {Promise<Buffer>} 拆分后的 PDF Buffer
 */
async function splitPDF(filePath, pages) {
  const pdfBytes = fs.readFileSync(filePath)
  const srcDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true })
  const totalPages = srcDoc.getPageCount()

  // 解析页码范围；未指定则提取全部页面
  let pageNumbers
  if (!pages || (typeof pages === 'string' && pages.trim() === '')) {
    pageNumbers = Array.from({ length: totalPages }, (_, i) => i + 1)
  } else if (typeof pages === 'string') {
    pageNumbers = parsePageRange(pages, totalPages)
  } else if (Array.isArray(pages)) {
    pageNumbers = pages.filter(p => p >= 1 && p <= totalPages)
  } else {
    throw new Error('页码范围格式不正确')
  }

  if (pageNumbers.length === 0) {
    throw new Error('没有有效的页面范围')
  }

  // 创建新 PDF 并复制指定页面
  const newDoc = await PDFDocument.create()
  for (const pageNum of pageNumbers) {
    const [copiedPage] = await newDoc.copyPages(srcDoc, [pageNum - 1]) // pdf-lib 0-indexed
    newDoc.addPage(copiedPage)
  }

  const outputBytes = await newDoc.save()
  return Buffer.from(outputBytes)
}

/**
 * 解析页码范围字符串
 * 例："1-3,5,7-10" → [1,2,3,5,7,8,9,10]
 */
function parsePageRange(rangeStr, totalPages) {
  const result = new Set()

  const parts = rangeStr.split(',')
  for (const part of parts) {
    const trimmed = part.trim()
    if (trimmed.includes('-')) {
      const [start, end] = trimmed.split('-').map(Number)
      if (!isNaN(start) && !isNaN(end)) {
        for (let i = Math.max(1, start); i <= Math.min(end, totalPages); i++) {
          result.add(i)
        }
      }
    } else {
      const num = Number(trimmed)
      if (!isNaN(num) && num >= 1 && num <= totalPages) {
        result.add(num)
      }
    }
  }

  return Array.from(result).sort((a, b) => a - b)
}

module.exports = { splitPDF }

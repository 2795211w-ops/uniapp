/**
 * PDF 合并服务
 * 使用 pdf-lib 实现纯 JS 端的 PDF 合并
 */

const { PDFDocument } = require('pdf-lib')
const fs = require('fs')

/**
 * 合并多个 PDF 文件
 * @param {string[]} filePaths - PDF 文件路径数组（按合并顺序）
 * @returns {Promise<Buffer>} 合并后的 PDF Buffer
 */
async function mergePDFs(filePaths) {
  const mergedDoc = await PDFDocument.create()

  for (const filePath of filePaths) {
    const pdfBytes = fs.readFileSync(filePath)
    const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true })
    const pages = await mergedDoc.copyPages(pdfDoc, pdfDoc.getPageIndices())
    pages.forEach(page => mergedDoc.addPage(page))
  }

  const mergedBytes = await mergedDoc.save()
  return Buffer.from(mergedBytes)
}

module.exports = { mergePDFs }

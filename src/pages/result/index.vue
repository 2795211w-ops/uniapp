<template>
  <view class="result-page">
    <!-- 成功状态 -->
    <view class="result-card">
      <text class="result-icon">✅</text>
      <text class="result-title">处理完成</text>
      <text class="result-desc">您的文件已处理完毕，观看广告后即可下载</text>

      <!-- 文件信息 -->
      <view class="file-card">
        <view class="file-card-icon">📄</view>
        <view class="file-card-info">
          <text class="file-card-name">{{ outputFileName || '处理结果' }}</text>
          <text class="file-card-type">{{ outputFileExt }} 文件</text>
        </view>
      </view>
    </view>

    <!-- 下载按钮 -->
    <view class="download-section">
      <button class="btn-download" @click="handleDownload">
        <text class="btn-download-icon">🎬</text>
        <text>观看广告后下载</text>
      </button>
      <text class="btn-download-hint">观看约15秒广告即可免费下载</text>
    </view>

    <!-- 重新处理 -->
    <view class="retry-section">
      <text class="retry-link" @click="goHome">返回首页</text>
    </view>

    <!-- 加载中 -->
    <view class="loading-modal" v-if="loading">
      <view class="loading-mask"></view>
      <view class="loading-content">
        <text class="loading-text">{{ loadingText }}</text>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { getTaskStatus, getDownloadUrl } from '@/utils/api.js'
import { AdManager } from '@/utils/ad.js'

const taskId = ref('')
const toolType = ref('')
const outputFileId = ref('')
const outputFileName = ref('')
const outputFileExt = ref('')

const loading = ref(false)
const loadingText = ref('')

// 文件扩展名映射
const extMap = {
  merge: 'PDF',
  split: 'PDF',
  img2pdf: 'PDF'
}

// 广告管理器
let adManager = null

onLoad((options) => {
  taskId.value = options.taskId || ''
  toolType.value = options.type || ''
  outputFileExt.value = extMap[toolType.value] || 'PDF'

  // 初始化广告
  adManager = new AdManager()
  adManager.init()

  // 获取任务结果
  fetchTaskResult()
})

async function fetchTaskResult() {
  try {
    const task = await getTaskStatus(taskId.value)
    outputFileId.value = task.outputFileId
    outputFileName.value = task.outputFileName || `处理结果.${outputFileExt.value.toLowerCase()}`
  } catch (err) {
    uni.showToast({ title: '获取任务结果失败', icon: 'none' })
  }
}

/** 处理下载：先看广告，看完下载 */
async function handleDownload() {
  if (loading.value) return

  // 防护：文件信息未加载时不执行
  if (!outputFileId.value) {
    uni.showToast({ title: '文件信息加载中，请稍后', icon: 'none' })
    return
  }

  loading.value = true
  loadingText.value = '正在加载广告...'

  try {
    // 🎯 核心变现点：激励视频
    const watched = await adManager.show({ maxRetries: 1 })

    if (watched) {
      // 用户看完广告（或广告失败兜底放行）→ 允许下载
      loadingText.value = '正在下载...'
      await startDownload()
    } else {
      // 用户中途关闭广告
      uni.showToast({
        title: '需要观看完整广告才能下载哦',
        icon: 'none',
        duration: 2000
      })
    }
  } catch (err) {
    console.error('下载流程出错', err)
    uni.showToast({ title: '下载失败，请重试', icon: 'none' })
  } finally {
    loading.value = false
  }
}

/** 执行文件下载 */
async function startDownload() {
  return new Promise((resolve, reject) => {
    const url = getDownloadUrl(outputFileId.value)

    uni.downloadFile({
      url,
      success(res) {
        if (res.statusCode === 200) {
          // 打开文件让用户预览/分享
          uni.openDocument({
            filePath: res.tempFilePath,
            showMenu: true, // 允许分享
            success() {
              uni.showToast({ title: '下载成功', icon: 'success' })
              resolve()
            },
            fail() {
              // openDocument 失败时尝试保存
              uni.saveFile({
                tempFilePath: res.tempFilePath,
                success(saved) {
                  uni.showToast({ title: '已保存到手机', icon: 'success' })
                  resolve()
                },
                fail(err) {
                  reject(err)
                }
              })
            }
          })
        } else {
          reject(new Error('下载失败'))
        }
      },
      fail(err) {
        reject(err)
      }
    })
  })
}

function goHome() {
  uni.reLaunch({ url: '/pages/index/index' })
}
</script>

<style lang="scss" scoped>
.result-page {
  padding: 32rpx 24rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.result-card {
  text-align: center;
  background: $bg-white;
  border-radius: $radius-md;
  padding: 48rpx 32rpx;
  width: 100%;
  box-shadow: $shadow-sm;
  margin-bottom: 40rpx;
}

.result-icon {
  font-size: 80rpx;
  display: block;
  margin-bottom: 16rpx;
}

.result-title {
  display: block;
  font-size: 34rpx;
  font-weight: 700;
  color: $text-primary;
  margin-bottom: 12rpx;
}

.result-desc {
  display: block;
  font-size: 26rpx;
  color: $text-hint;
  margin-bottom: 28rpx;
}

.file-card {
  display: flex;
  align-items: center;
  background: $bg-color;
  border-radius: $radius-sm;
  padding: 20rpx 24rpx;
  text-align: left;
}

.file-card-icon {
  font-size: 44rpx;
  margin-right: 16rpx;
}

.file-card-info {
  flex: 1;
}

.file-card-name {
  display: block;
  font-size: 26rpx;
  color: $text-primary;
  font-weight: 500;
}

.file-card-type {
  font-size: 22rpx;
  color: $text-hint;
}

.download-section {
  text-align: center;
  margin-bottom: 32rpx;
}

.btn-download {
  width: 520rpx;
  height: 96rpx;
  line-height: 96rpx;
  background: $primary;
  color: #fff;
  font-size: 32rpx;
  font-weight: 600;
  border-radius: 48rpx;
  border: none;
  margin-bottom: 16rpx;
  display: flex;
  align-items: center;
  justify-content: center;

  &::after {
    border: none;
  }
}

.btn-download-icon {
  font-size: 36rpx;
  margin-right: 12rpx;
}

.btn-download-hint {
  display: block;
  font-size: 24rpx;
  color: $text-hint;
}

.retry-section {
  text-align: center;
}

.retry-link {
  font-size: 28rpx;
  color: $primary;
  text-decoration: underline;
}

/* 加载弹窗 */
.loading-modal {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
}

.loading-mask {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.3);
}

.loading-content {
  position: relative;
  background: $bg-white;
  border-radius: $radius-md;
  padding: 40rpx 48rpx;
}

.loading-text {
  font-size: 28rpx;
  color: $text-primary;
}
</style>

<template>
  <view class="tool-page">
    <!-- 功能标题 -->
    <view class="tool-header">
      <text class="tool-title">{{ toolConfig.icon }} {{ toolConfig.title }}</text>
      <text class="tool-subtitle">{{ toolConfig.subtitle }}</text>
    </view>

    <!-- 文件选择区域 -->
    <view class="file-section">
      <!-- 空状态：未选文件 -->
      <view v-if="files.length === 0" class="file-empty" @click="selectFiles">
        <text class="empty-icon">📂</text>
        <text class="empty-text">{{ toolConfig.selectHint }}</text>
        <text class="empty-sub">支持从微信聊天记录中选择文件</text>
      </view>

      <!-- 已选文件列表 -->
      <view v-else class="file-list">
        <view
          v-for="(file, index) in files"
          :key="index"
          class="file-item"
          :class="{ 'file-item--dragging': dragIndex === index }"
        >
          <view class="file-rank" v-if="files.length > 1">
            <text class="file-rank-num">{{ index + 1 }}</text>
          </view>
          <view class="file-info">
            <text class="file-name">{{ file.name }}</text>
            <text class="file-size">{{ formatFileSize(file.size || 0) }}</text>
          </view>
          <view class="file-actions">
            <!-- 多文件时支持拖拽排序 -->
            <view
              v-if="files.length > 1 && toolConfig.sortable"
              class="file-move"
              @click.stop="moveFile(index, -1)"
            >
              <text>↑</text>
            </view>
            <view
              v-if="files.length > 1 && toolConfig.sortable"
              class="file-move"
              @click.stop="moveFile(index, 1)"
            >
              <text>↓</text>
            </view>
            <view class="file-delete" @click.stop="removeFile(index)">
              <text>✕</text>
            </view>
          </view>
        </view>

        <!-- 继续添加（合并/图片转PDF） -->
        <view
          v-if="toolConfig.multiFile"
          class="file-add"
          @click="selectFiles"
        >
          <text>+ 继续添加</text>
        </view>
      </view>
    </view>

    <!-- 处理按钮 -->
    <view class="action-section" v-if="files.length > 0">
      <button
        class="btn-process"
        :class="{ 'btn-process--disabled': uploading }"
        :disabled="uploading"
        @click="startProcess"
      >
        {{ uploading ? '处理中...' : toolConfig.btnText }}
      </button>
    </view>

    <!-- 进度弹窗 -->
    <view class="progress-modal" v-if="showProgress">
      <view class="progress-mask"></view>
      <view class="progress-content">
        <text class="progress-title">正在处理...</text>
        <view class="progress-bar">
          <view class="progress-fill" :style="{ width: progress + '%' }"></view>
        </view>
        <text class="progress-text">{{ progressText }}</text>
        <text class="progress-hint">文件不会上传到第三方，处理后自动清理</text>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onLoad, onUnload } from '@dcloudio/uni-app'
import { choosePdfFile, chooseImages, formatFileSize } from '@/utils/upload.js'
import { uploadFile, createTask, pollTask } from '@/utils/api.js'

// 当前工具类型
const toolType = ref('')

// 各功能配置
const toolConfigs = {
  merge: {
    icon: '📄+📄',
    title: 'PDF 合并',
    subtitle: '多个 PDF 按顺序合并为一个文件',
    selectHint: '点击选择 PDF 文件（可多选）',
    btnText: '开始合并',
    multiFile: true,
    sortable: true,
    chooseFn: () => choosePdfFile(10)
  },
  split: {
    icon: '✂️',
    title: 'PDF 拆分',
    subtitle: '提取 PDF 中的指定页面',
    selectHint: '点击选择要拆分的 PDF 文件',
    btnText: '开始拆分',
    multiFile: false,
    sortable: false,
    chooseFn: () => choosePdfFile(1)
  },
  img2pdf: {
    icon: '🖼️→📄',
    title: '图片转 PDF',
    subtitle: '多张图片按顺序合成 PDF 文件',
    selectHint: '点击选择图片（可多选）',
    btnText: '生成 PDF',
    multiFile: true,
    sortable: true,
    chooseFn: () => chooseImages(20)
  }
}

const toolConfig = computed(() => toolConfigs[toolType.value] || toolConfigs.merge)

// 文件列表
const files = ref([])

// 处理状态
const uploading = ref(false)
const showProgress = ref(false)
const progress = ref(0)
const progressText = ref('')

// 轮询取消句柄（页面销毁时清理）
let pollCancel = null

// 拖拽排序
const dragIndex = ref(-1)

onLoad((options) => {
  toolType.value = options.type || 'merge'
  uni.setNavigationBarTitle({
    title: toolConfigs[toolType.value]?.title || 'PDF 工具箱'
  })
})

// 页面销毁时取消轮询，防止泄漏到已销毁的组件
onUnload(() => {
  if (pollCancel) {
    pollCancel()
    pollCancel = null
  }
})

/** 选择文件 */
async function selectFiles() {
  try {
    const selected = await toolConfig.value.chooseFn()
    if (toolConfig.value.multiFile) {
      files.value = [...files.value, ...selected]
    } else {
      files.value = selected
    }
  } catch (err) {
    if (!err.cancelled) {
      uni.showToast({ title: err.msg || '选择失败', icon: 'none' })
    }
  }
}

/** 删除文件 */
function removeFile(index) {
  files.value.splice(index, 1)
}

/** 移动文件位置 */
function moveFile(index, direction) {
  const newIndex = index + direction
  if (newIndex < 0 || newIndex >= files.value.length) return
  const temp = files.value[index]
  files.value[index] = files.value[newIndex]
  files.value[newIndex] = temp
  // 触发视图更新
  files.value = [...files.value]
}

/** 开始处理 */
async function startProcess() {
  if (files.value.length === 0 || uploading.value) return

  uploading.value = true
  showProgress.value = true
  progress.value = 0
  progressText.value = '正在上传文件...'

  try {
    // 1. 串行上传所有文件
    const fileIds = []
    for (let i = 0; i < files.value.length; i++) {
      progressText.value = `正在上传文件 (${i + 1}/${files.value.length})...`
      progress.value = Math.floor((i / files.value.length) * 30)
      const result = await uploadFile(files.value[i].path)
      fileIds.push(result.fileId)
    }

    // 2. 创建处理任务
    progress.value = 35
    progressText.value = '任务已创建，处理中...'
    const task = await createTask(toolType.value, fileIds)

    // 3. 轮询任务进度
    const { promise, cancel } = pollTask(task.taskId, {
      interval: 1000,
      onProgress(data) {
        progress.value = 35 + Math.floor(data.progress * 0.6)
        progressText.value = `正在处理中 ${data.progress}%...`
      }
    })
    pollCancel = cancel
    await promise
    pollCancel = null

    // 4. 完成
    progress.value = 100
    progressText.value = '处理完成！'

    // 短暂延迟后跳转结果页
    setTimeout(() => {
      showProgress.value = false
      uploading.value = false
      uni.navigateTo({
        url: `/pages/result/index?taskId=${task.taskId}&type=${toolType.value}`
      })
    }, 500)

  } catch (err) {
    showProgress.value = false
    uploading.value = false
    uni.showToast({
      title: err.msg || err.error_msg || '处理失败，请重试',
      icon: 'none',
      duration: 2500
    })
  }
}
</script>

<style lang="scss" scoped>
.tool-page {
  padding: 32rpx 24rpx;
  min-height: 100vh;
}

.tool-header {
  text-align: center;
  padding: 24rpx 0 32rpx;
}

.tool-title {
  display: block;
  font-size: 36rpx;
  font-weight: 700;
  color: $text-primary;
  margin-bottom: 10rpx;
}

.tool-subtitle {
  font-size: 26rpx;
  color: $text-hint;
}

.file-section {
  margin-bottom: 32rpx;
}

.file-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 80rpx 40rpx;
  background: $bg-white;
  border-radius: $radius-md;
  border: 2rpx dashed $border-color;

  .empty-icon {
    font-size: 72rpx;
    margin-bottom: 20rpx;
  }

  .empty-text {
    font-size: 28rpx;
    color: $primary;
    font-weight: 500;
    margin-bottom: 8rpx;
  }

  .empty-sub {
    font-size: 24rpx;
    color: $text-hint;
  }
}

.file-list {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.file-item {
  display: flex;
  align-items: center;
  background: $bg-white;
  border-radius: $radius-sm;
  padding: 20rpx 16rpx;
  box-shadow: $shadow-sm;

  &--dragging {
    opacity: 0.6;
  }
}

.file-rank {
  width: 48rpx;
  height: 48rpx;
  border-radius: 50%;
  background: $primary;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 16rpx;
  flex-shrink: 0;
}

.file-rank-num {
  font-size: 24rpx;
  color: #fff;
  font-weight: 600;
}

.file-info {
  flex: 1;
  overflow: hidden;
}

.file-name {
  display: block;
  font-size: 26rpx;
  color: $text-primary;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-size {
  font-size: 22rpx;
  color: $text-hint;
}

.file-actions {
  display: flex;
  align-items: center;
  gap: 8rpx;
  flex-shrink: 0;
}

.file-move {
  width: 48rpx;
  height: 48rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background: $bg-color;
  border-radius: $radius-sm;
  font-size: 24rpx;
  color: $text-secondary;
}

.file-delete {
  width: 48rpx;
  height: 48rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  color: $danger;
  font-size: 28rpx;
}

.file-add {
  text-align: center;
  padding: 24rpx;
  background: $bg-white;
  border-radius: $radius-sm;
  border: 2rpx dashed $border-color;
  font-size: 26rpx;
  color: $primary;
}

.action-section {
  padding: 0 40rpx;
}

.btn-process {
  width: 100%;
  height: 88rpx;
  line-height: 88rpx;
  background: $primary;
  color: #fff;
  font-size: 32rpx;
  font-weight: 600;
  border-radius: $radius-lg;
  border: none;
  text-align: center;

  &--disabled {
    opacity: 0.5;
  }

  &::after {
    border: none;
  }
}

/* 进度弹窗 */
.progress-modal {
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

.progress-mask {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.4);
}

.progress-content {
  position: relative;
  background: $bg-white;
  border-radius: $radius-md;
  padding: 48rpx 40rpx;
  width: 560rpx;
  text-align: center;
}

.progress-title {
  display: block;
  font-size: 30rpx;
  font-weight: 600;
  color: $text-primary;
  margin-bottom: 24rpx;
}

.progress-bar {
  width: 100%;
  height: 12rpx;
  background: $bg-color;
  border-radius: 6rpx;
  overflow: hidden;
  margin-bottom: 16rpx;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, $primary, #7B93FF);
  border-radius: 6rpx;
  transition: width 0.3s ease;
  min-width: 4rpx;
}

.progress-text {
  display: block;
  font-size: 26rpx;
  color: $text-secondary;
  margin-bottom: 20rpx;
}

.progress-hint {
  font-size: 22rpx;
  color: $text-hint;
}
</style>

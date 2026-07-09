<template>
  <view class="home">
    <!-- 头部 -->
    <view class="header">
      <text class="header-title">PDF 工具箱</text>
      <text class="header-desc">免费好用，看广告即可下载处理结果</text>
    </view>

    <!-- 功能卡片 -->
    <view class="tool-grid">
      <view
        v-for="tool in tools"
        :key="tool.type"
        class="tool-card"
        hover-class="tool-card--hover"
        @click="goTool(tool.type)"
      >
        <text class="tool-icon">{{ tool.icon }}</text>
        <view class="tool-info">
          <text class="tool-name">{{ tool.name }}</text>
          <text class="tool-desc">{{ tool.desc }}</text>
        </view>
        <text class="tool-arrow">→</text>
      </view>
    </view>

    <!-- 处理说明 -->
    <view class="tips">
      <text class="tips-title">使用流程</text>
      <view class="tips-list">
        <text class="tips-item">1. 选择要处理的 PDF 文件（可从微信聊天记录选取）</text>
        <text class="tips-item">2. 上传并等待处理完成</text>
        <text class="tips-item">3. 观看 15 秒广告即可下载</text>
      </view>
    </view>
  </view>
</template>

<script setup>
const tools = [
  {
    type: 'merge',
    icon: '📄+📄',
    name: 'PDF 合并',
    desc: '多个 PDF 合为一个'
  },
  {
    type: 'split',
    icon: '✂️',
    name: 'PDF 拆分',
    desc: '提取指定页面'
  },
  {
    type: 'img2pdf',
    icon: '🖼️→📄',
    name: '图片转 PDF',
    desc: '多张图片合成 PDF'
  }
]

function goTool(type) {
  uni.navigateTo({
    url: `/pages/tool/index?type=${type}`
  })
}
</script>

<style lang="scss" scoped>
.home {
  padding: 32rpx 24rpx;
  padding-bottom: 48rpx;
}

.header {
  text-align: center;
  padding: 40rpx 0 32rpx;
}

.header-title {
  display: block;
  font-size: 40rpx;
  font-weight: 700;
  color: $primary;
  margin-bottom: 12rpx;
}

.header-desc {
  font-size: 26rpx;
  color: $text-hint;
}

.tool-grid {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
  margin-bottom: 40rpx;
}

.tool-card {
  display: flex;
  align-items: center;
  background: $bg-white;
  border-radius: $radius-md;
  padding: 32rpx 24rpx;
  box-shadow: $shadow-sm;

  &--hover {
    transform: scale(0.98);
    background: $primary-light;
  }
}

.tool-icon {
  font-size: 48rpx;
  margin-right: 24rpx;
  width: 80rpx;
  text-align: center;
}

.tool-info {
  flex: 1;
}

.tool-name {
  display: block;
  font-size: 30rpx;
  font-weight: 600;
  color: $text-primary;
  margin-bottom: 6rpx;
}

.tool-desc {
  font-size: 24rpx;
  color: $text-hint;
}

.tool-arrow {
  font-size: 32rpx;
  color: $text-hint;
}

.tips {
  background: $bg-white;
  border-radius: $radius-md;
  padding: 28rpx 24rpx;
  box-shadow: $shadow-sm;
}

.tips-title {
  display: block;
  font-size: 28rpx;
  font-weight: 600;
  color: $text-primary;
  margin-bottom: 16rpx;
}

.tips-item {
  display: block;
  font-size: 26rpx;
  color: $text-secondary;
  line-height: 2;
}
</style>

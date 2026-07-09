/**
 * 应用配置
 * 开发环境和生产环境自动切换
 */

// #ifdef MP-WEIXIN
// 微信小程序环境自动获取
const accountInfo = wx.getAccountInfoSync ? wx.getAccountInfoSync() : {}
const isDev = accountInfo.miniProgram?.envVersion !== 'release'
// #endif

// #ifndef MP-WEIXIN
const isDev = true
// #endif

const config = {
  // API 地址
  // 开发环境：本地服务器（需在微信开发者工具中勾选"不校验合法域名"）
  // 生产环境：HTTPS 服务器域名（需在小程序后台配置 request 合法域名）
  apiBaseUrl: isDev
    ? 'http://localhost:3000/api'
    : 'https://your-domain.com/api', // TODO: 替换为你的服务器域名

  // 激励视频广告单元ID
  // 开发阶段用测试ID，上线前在微信公众平台→流量主→广告管理获取
  adUnitIds: {
    rewardedVideo: 'adunit-xxxxxxxxxxxxxxxx' // TODO: 替换为正式广告单元ID
  },

  // 是否为开发环境
  isDev
}

export default config

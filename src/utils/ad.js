/**
 * 广告 SDK 封装
 *
 * 微信小程序激励视频广告管理器
 * - 初始化、展示、状态监听
 * - 广告加载失败时允许免费下载（用户体验兜底）
 *
 * 使用方式：
 *   import { AdManager } from '@/utils/ad.js'
 *   const ad = new AdManager()
 *   const watched = await ad.show()
 *   if (watched) { /* 允许下载 * / }
 */

import config from '@/config.js'

export class AdManager {
  /**
   * @param {string} adUnitId - 激励视频广告单元ID，不传则使用配置文件中的值
   */
  constructor(adUnitId) {
    this.adUnitId = adUnitId || config.adUnitIds.rewardedVideo
    this.ad = null
    this.isLoaded = false
    this.isShowing = false

    // 广告失败统计（本地记录）
    this.failCount = 0
    this.totalCount = 0
  }

  /**
   * 创建并初始化激励视频广告实例
   * 需在页面 onReady 中调用
   */
  init() {
    // #ifdef MP-WEIXIN
    if (!wx.createRewardedVideoAd) {
      console.warn('[AdManager] 当前环境不支持激励视频广告')
      return
    }

    this.ad = wx.createRewardedVideoAd({
      adUnitId: this.adUnitId,
      multiton: false // 单例模式
    })

    // 加载成功
    this.ad.onLoad(() => {
      console.log('[AdManager] 广告加载成功')
      this.isLoaded = true
    })

    // 加载失败
    this.ad.onError((err) => {
      console.error('[AdManager] 广告加载失败', err)
      this.isLoaded = false
      this.failCount++
    })

    // 用户关闭广告（关键回调）
    this.ad.onClose((res) => {
      this.isShowing = false
      this.isLoaded = false

      if (res && res.isEnded) {
        // 用户完整看完 → 回调在 show() 的 Promise 中处理
        this._closeResolve && this._closeResolve(true)
      } else {
        // 用户中途关闭 → 视为未完成
        this._closeResolve && this._closeResolve(false)
      }
      this._closeResolve = null
    })
    // #endif
  }

  /**
   * 展示激励视频广告
   *
   * 策略：
   * 1. 广告已加载 → 直接展示
   * 2. 广告未加载 → 先 load() 再 show()
   * 3. 广告展示失败 → 允许多次重试，最终失败时免费放行（兜底）
   *
   * @param {object} options
   * @param {number} options.maxRetries - 最大重试次数，默认1
   * @returns {Promise<boolean>} true=看完或兜底放行  false=用户关闭
   */
  async show(options = {}) {
    const { maxRetries = 1 } = options
    this.totalCount++

    // #ifndef MP-WEIXIN
    // 非微信环境（开发调试），直接放行
    return true
    // #endif

    // #ifdef MP-WEIXIN
    if (!this.ad) {
      console.warn('[AdManager] 广告未初始化')
      return true // 兜底放行
    }

    let retries = 0

    while (retries <= maxRetries) {
      try {
        await this._doShow()
        return true // 用户看完了
      } catch (err) {
        if (err === 'user_cancelled') {
          // 用户主动关闭，不放行
          return false
        }
        // 广告加载/展示失败，重试
        retries++
        console.warn(`[AdManager] 广告失败，第${retries}次重试`)
      }
    }

    // 重试耗尽 → 兜底放行，记录损耗
    this.failCount++
    console.warn(`[AdManager] 广告重试耗尽，兜底放行 (失败率: ${this.failCount}/${this.totalCount})`)
    return true
    // #endif
  }

  /**
   * 执行一次广告展示
   */
  _doShow() {
    return new Promise((resolve, reject) => {
      this._closeResolve = null

      const showAd = () => {
        this.ad.show()
          .then(() => {
            this.isShowing = true
            // 等待 onClose 回调
            this._closeResolve = (finished) => {
              if (finished) {
                resolve()
              } else {
                reject('user_cancelled')
              }
            }
          })
          .catch((err) => {
            // show 失败，尝试重新 load
            console.warn('[AdManager] show失败，尝试重新加载', err)
            this.ad.load()
              .then(() => {
                return this.ad.show()
              })
              .then(() => {
                this._closeResolve = (finished) => {
                  finished ? resolve() : reject('user_cancelled')
                }
              })
              .catch((err2) => {
                reject(err2)
              })
          })
      }

      // 如果已加载，直接展示；否则先加载
      if (this.isLoaded) {
        showAd()
      } else {
        this.ad.load()
          .then(() => {
            this.isLoaded = true
            showAd()
          })
          .catch((err) => {
            reject(err)
          })
      }
    })
  }

  /**
   * 获取广告统计
   */
  getStats() {
    return {
      failCount: this.failCount,
      totalCount: this.totalCount,
      failRate: this.totalCount > 0 ? this.failCount / this.totalCount : 0
    }
  }

  /**
   * 销毁广告实例
   */
  destroy() {
    if (this.ad) {
      this.ad.destroy()
      this.ad = null
      this.isLoaded = false
    }
  }
}

/**
 * 创建单例广告管理器（全局唯一）
 */
let instance = null
export function getAdManager(adUnitId) {
  if (!instance) {
    instance = new AdManager(adUnitId || config.adUnitIds.rewardedVideo)
  }
  return instance
}

import { onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'

/** 刀架滑轨：一件共享的激活指示器沿导航滑到当前项（见 base.css 的 .nav-slider）。
 *
 *  为什么不让每项自己亮：逐项各自的缩放读起来是"两件东西各自动了一下"；
 *  一整条滑过去读起来才是"刀架换位"——一个机构，一次移动。
 *
 *  **位置动画只走 transform**：目标尺寸在测量时直接写入，不做 width/height 过渡。
 *  斜切条必须按真实尺寸绘制；若把 1px 高的裁剪结果拉长，底边会插值成半透明。
 *
 *  测量时机有三处，缺一不可：
 *  1. 路由变化后（nextTick）—— 激活项换了；
 *  2. 字体加载完（fonts.ready）—— 中文字体晚到会把导航项撑宽，滑块长度就短了；
 *  3. 容器尺寸变化（ResizeObserver）—— 窗口缩放、窄屏抽屉开合。
 *  另外滚动容器是 sticky（StaffLayout）或页面滚回顶部（router 的 scrollBehavior），
 *  两者都不改变 offsetTop/offsetLeft 的参照，所以滚动不需要重新测量。
 *
 *  减少动效下**仍然定位**，只是 CSS 把过渡关掉（滑块直接跳到目标）。
 *  它是"当前在哪一页"的指示，不是装饰 —— 没有它导航就少一个线索。
 */
export function useNavSlider(
  container: Ref<HTMLElement | null>,
  /** 会随导航变化的**依赖源**（路由路径 / 回退后的栏目路径）。
   *  它只负责"什么时候该重新量"，不负责选元素 —— 早期版本把选择器函数当成
   *  watch 的源，而那个函数返回的是常量字符串，永远不触发，滑块只会停在首帧位置，
   *  不报错、看起来"能用"（每次都是硬跳）。 */
  activeKey: () => unknown,
  { vertical = false, selector = '.nav-link--active' }: { vertical?: boolean; selector?: string } = {},
): void {
  const slider = ref<HTMLElement | null>(null)
  let first = true
  let ro: ResizeObserver | undefined

  function place(): void {
    const host = container.value
    const bar = slider.value
    if (!host || !bar) return
    const target = host.querySelector<HTMLElement>(selector)
    if (!target) {
      bar.style.opacity = '0'
      return
    }
    bar.style.opacity = '1'
    // 指示线贴激活块的原始外缘；斜切只留在背景右侧，不再影响定位与长度。
    const x = target.offsetLeft
    const y = target.offsetTop
    // 尺寸只在测量时写入，不参与过渡，避免缩放细线把边缘插值成半透明。
    const length = vertical ? target.offsetHeight : target.offsetWidth
    if (vertical) {
      bar.style.height = `${length}px`
    } else {
      bar.style.width = `${length}px`
    }
    bar.style.transform = `translate3d(${x}px, ${y}px, 0)`
    if (first) {
      bar.dataset.first = 'true'
      // 首帧定位不加过渡（理由见 base.css 的 .nav-slider），下一帧再放开。
      // 两条兜底并存：rAF 在个别环境（内嵌 WebView、后台标签页）不跑，
      // 只挂 rAF 的话 data-first 会永远留着，滑块从此再也不会滑 ——
      // 而它看起来仍然"能定位"，只是每次都是硬跳，不报错。
      const release = (): void => {
        if (!bar.isConnected) return
        delete bar.dataset.first
        first = false
      }
      requestAnimationFrame(release)
      setTimeout(release, 80)
    }
  }

  onMounted(() => {
    const host = container.value
    if (!host) return
    // 滑块由 JS 建、插在导航容器的第一个子节点之前 —— 不放进模板，
    // 因为三处导航（横向顶栏 / 纵向侧栏 / 底部标签栏）结构完全不同，
    // 模板里各写一份等于三份重复的几何宿主。
    const bar = document.createElement('span')
    bar.className = 'nav-slider'
    bar.dataset.orientation = vertical ? 'vertical' : 'horizontal'
    bar.setAttribute('aria-hidden', 'true')
    host.appendChild(bar)
    slider.value = bar
    place()

    // 字体晚到会把项撑宽：fonts.ready 之后重量一次。
    void document.fonts?.ready.then(place)
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(place)
      ro.observe(host)
    }
  })

  watch(activeKey, () => {
    // 先同步量一次（激活类在同一个 tick 里就落好了），再等一帧重量一次：
    // 窄屏抽屉里的导航要等它渲染出来才量得准。
    // 两条路径并存是刻意的 —— rAF 在后台标签页里不跑，只挂 rAF 的话
    // 切回前台时滑块会停在上一个位置，直到下一次导航才纠正。
    place()
    requestAnimationFrame(place)
    setTimeout(place, 90)
  })

  onBeforeUnmount(() => {
    ro?.disconnect()
    slider.value?.remove()
  })
}

// jsdom 缺少浏览器 API，这里补上 store/theme 依赖的最小实现。
;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
if (!window.matchMedia) {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia
}
if (!globalThis.ResizeObserver) {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver
}
// jsdom 没有 2D 画布实现；画板与图表在测试里需要一个不抛错的最小桩。
if (typeof HTMLCanvasElement !== 'undefined') {
  HTMLCanvasElement.prototype.getContext = (() =>
    new Proxy(
      {},
      {
        get: (_target, key) => (key === 'canvas' ? null : () => ({ addColorStop() {} })),
        set: () => true,
      },
    )) as unknown as typeof HTMLCanvasElement.prototype.getContext
}

// jsdom 不实现滚动；路由切换时 App 会重置页面与主区域的滚动位置。
if (typeof window !== 'undefined' && !window.scrollTo) {
  window.scrollTo = () => {}
}
if (typeof Element !== 'undefined' && !Element.prototype.scrollTo) {
  Element.prototype.scrollTo = () => {}
}

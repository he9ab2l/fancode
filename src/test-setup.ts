// Node 22+ 自带 Web Storage，未带 --localstorage-file 时取值为 undefined，
// 会盖住 jsdom 的实现。用挂在 Storage.prototype 上的内存实现补上，
// 这样仍可通过 spyOn(Storage.prototype, 'setItem') 观察写入。
if (typeof Storage !== 'undefined' && !globalThis.localStorage) {
  const buckets = new WeakMap<object, Map<string, string>>()
  const bucket = (self: object) => {
    let map = buckets.get(self)
    if (!map) {
      map = new Map()
      buckets.set(self, map)
    }
    return map
  }
  const proto = Storage.prototype as unknown as Record<string, unknown>
  proto.getItem = function (this: object, key: string) {
    const value = bucket(this).get(String(key))
    return value === undefined ? null : value
  }
  proto.setItem = function (this: object, key: string, value: string) {
    bucket(this).set(String(key), String(value))
  }
  proto.removeItem = function (this: object, key: string) {
    bucket(this).delete(String(key))
  }
  proto.clear = function (this: object) {
    bucket(this).clear()
  }
  proto.key = function (this: object, index: number) {
    return [...bucket(this).keys()][index] ?? null
  }
  const lengthDesc = Object.getOwnPropertyDescriptor(Storage.prototype, 'length')
  if (!lengthDesc || lengthDesc.configurable) {
    Object.defineProperty(Storage.prototype, 'length', {
      configurable: true,
      get(this: object) {
        return bucket(this).size
      },
    })
  }
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: Object.create(Storage.prototype),
  })
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: Object.create(Storage.prototype),
  })
}

// jsdom 缺少浏览器 API，这里补上 store/theme 依赖的最小实现。
;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
if (typeof window !== 'undefined' && !window.matchMedia) {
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
if (typeof Element !== 'undefined' && !Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {}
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

// jsdom 不实现滚动（调用只会打 not-implemented 警告）；路由切换会重置滚动位置。
if (typeof window !== 'undefined') {
  window.scrollTo = () => {}
}
if (typeof Element !== 'undefined') {
  Element.prototype.scrollTo = () => {}
}

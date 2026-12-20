// Mulberry32. Use only the local stream, never Math.random() or the clock.
export function randomFor(seed) {
  let state = seed
  function integer(min, max) {
    state = (state + 0x6d2b79f5) >>> 0
    let x = Math.imul(state ^ (state >>> 15), state | 1)
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
    const fraction = ((x ^ (x >>> 14)) >>> 0) / 2 ** 32
    return min + Math.floor(fraction * (max - min + 1))
  }

  function pick(items) {
    return items[integer(0, items.length - 1)]
  }

  return { integer, pick }
}

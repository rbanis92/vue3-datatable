import { VIEWPORT_MARGIN } from './constants'

const GAP = 4

/**
 * Places a menu below its button. The menu has "position: fixed", so the scrolling table does not cut it off.
 * It opens upwards when there is no space below.
 */
export function placeMenu (menu, button) {
  menu.style.left = '0px'
  menu.style.top = '0px'
  // not zero inside an element with "transform", which moves fixed elements
  const origin = menu.getBoundingClientRect()
  const target = button.getBoundingClientRect()
  const width = menu.offsetWidth
  const height = menu.offsetHeight
  const maxLeft = window.innerWidth - width - VIEWPORT_MARGIN
  const maxTop = window.innerHeight - height - VIEWPORT_MARGIN

  const isRtl = getComputedStyle(button).direction === 'rtl'
  const left = isRtl ? target.left : target.right - width
  const below = target.bottom + GAP
  const above = target.top - height - GAP
  const top = below > maxTop && above >= VIEWPORT_MARGIN ? above : below

  menu.style.left = `${Math.max(VIEWPORT_MARGIN, Math.min(left, maxLeft)) - origin.left}px`
  menu.style.top = `${Math.max(VIEWPORT_MARGIN, Math.min(top, maxTop)) - origin.top}px`
}

/**
 * Closes an open menu on a click outside, Escape, scrolling and resizing
 * @returns {Function} removes the listeners
 */
export function onLeaveMenu (menu, button, close) {
  const isInside = target => target instanceof Node && (menu.contains(target) || button.contains(target))
  const onPointer = event => { if (!isInside(event.target)) close() }
  const onScroll = event => { if (!(event.target instanceof Node) || !menu.contains(event.target)) close() }
  const onKey = event => {
    if (event.key !== 'Escape') return
    event.stopPropagation()
    close()
    button.focus()
  }
  document.addEventListener('pointerdown', onPointer, true)
  document.addEventListener('keydown', onKey, true)
  window.addEventListener('scroll', onScroll, true)
  window.addEventListener('resize', close)

  return () => {
    document.removeEventListener('pointerdown', onPointer, true)
    document.removeEventListener('keydown', onKey, true)
    window.removeEventListener('scroll', onScroll, true)
    window.removeEventListener('resize', close)
  }
}

import { onLeaveMenu, placeMenu } from './menu'

const MAX_BUTTONS = 3

const isShown = node => !node.matches('script, style, input[type="hidden"], [hidden]')
const isAction = node => node.matches('a, button, form')

function isView (node) {
  const text = [node.textContent, node.getAttribute('title'), node.getAttribute('aria-label')].join(' ')
  return /\bview\b/i.test(text)
}

/**
 * Tidies action buttons sent by the server as HTML: two or three become one group,
 * of four or more one stays visible and the others go to a menu.
 * The buttons are moved, not copied, so their event listeners still work.
 */
export function normalizeRowActions (tbody, text) {
  tbody.querySelectorAll(':scope > tr > td:last-child').forEach(cell => {
    // content of slots belongs to Vue and must not be moved
    if (cell.querySelector('.v3dt-cell, .v3dt-actions')) return
    const children = Array.from(cell.children)
    const container = children.length === 1 && !isAction(children[0]) ? children[0] : cell
    normalize(container, text)
  })
}

function normalize (container, text) {
  // text or badges between the buttons have a meaning, such a cell is left alone
  const hasText = Array.from(container.childNodes).some(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim())
  if (hasText) return
  const shown = Array.from(container.children).filter(isShown)
  if (shown.length < 2 || !shown.every(isAction)) return

  const group = document.createElement('div')
  group.className = 'v3dt-actions'

  if (shown.length <= MAX_BUTTONS) {
    group.append(...shown)
    container.append(group)
    return
  }

  const primary = shown.find(node => node.hasAttribute('data-primary')) || shown.find(isView) || shown[0]
  const toggle = document.createElement('button')
  toggle.type = 'button'
  toggle.className = 'v3dt-actions-toggle'
  toggle.setAttribute('aria-haspopup', 'true')
  toggle.setAttribute('aria-expanded', 'false')
  toggle.setAttribute('aria-label', text.moreActions)

  const menu = document.createElement('div')
  menu.className = 'v3dt-menu v3dt-actions-menu'
  menu.hidden = true
  menu.append(...shown.filter(node => node !== primary))

  group.append(primary, toggle, menu)
  container.append(group)
}

/** Opens and closes the menus made by normalizeRowActions() */
export function useRowActionMenus () {
  let closeCurrent = null

  function close () {
    if (closeCurrent) closeCurrent()
  }

  function onClick (event) {
    const toggle = event.target instanceof Element ? event.target.closest('.v3dt-actions-toggle') : null
    if (!toggle) {
      // an action was chosen
      if (event.target instanceof Element && event.target.closest('.v3dt-actions-menu')) close()
      return
    }
    const isOpen = toggle.getAttribute('aria-expanded') === 'true'
    close()
    if (isOpen) return

    const menu = toggle.nextElementSibling
    menu.hidden = false
    toggle.setAttribute('aria-expanded', 'true')
    placeMenu(menu, toggle)
    const removeListeners = onLeaveMenu(menu, toggle, close)
    closeCurrent = () => {
      closeCurrent = null
      removeListeners()
      menu.hidden = true
      toggle.setAttribute('aria-expanded', 'false')
    }
  }

  return { onClick, close }
}

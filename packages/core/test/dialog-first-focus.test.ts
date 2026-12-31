// @vitest-environment jsdom
// VoiceOver in Safari on a Mac often misses focus that goes straight to a
// control in a dialog that just showed.
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import { createStore } from "../src/foundation/kernel/store"
import { createPopupLayer, modalTriple } from "../src/foundation/popups/popup"
import type { PopupBehaviorName } from "../src/foundation/popups/popup-behavior"

Element.prototype.getAnimations ??= () => []
document.head.append(
  Object.assign(document.createElement("style"), {
    textContent: "[popover] { display: block !important }",
  })
)

let unbind: (() => void) | undefined

function browser(platform: string, vendor: string) {
  vi.spyOn(navigator, "platform", "get").mockReturnValue(platform)
  vi.spyOn(navigator, "vendor", "get").mockReturnValue(vendor)
}

beforeEach(() => {
  browser("MacIntel", "Apple Computer, Inc.")
})

afterEach(() => {
  unbind?.()
  unbind = undefined
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

async function openPopup(preset: PopupBehaviorName = "dialog", inside = false) {
  const trigger = document.body.appendChild(document.createElement("button"))
  const el = document.body.appendChild(document.createElement("div"))
  el.tabIndex = -1
  const field = el.appendChild(document.createElement("input"))
  const store = createStore({ open: false, mounted: false }, [])
  const popup = createPopupLayer({
    preset,
    store,
    trigger: () => trigger,
    close: () => store.set({ open: false }),
    modal: () => modalTriple(true),
  })
  unbind = popup.bind(el, { initialFocus: () => field })
  ;(inside ? field : trigger).focus()
  const focused: EventTarget[] = []
  el.addEventListener("focusin", (event) => focused.push(event.target!))
  popup.opening("keyboard")
  store.set({ open: true })
  await Promise.resolve()
  return { trigger, el, field, store, focused }
}

test("a dialog takes focus before its control in Safari on a Mac", async () => {
  const { el, field, store, trigger, focused } = await openPopup()
  expect(focused).toEqual([el, field])
  expect(document.activeElement).toBe(field)
  store.set({ open: false })
  expect(document.activeElement).toBe(trigger)
})

test("a dialog whose field focused itself as it mounted leaves focus there", async () => {
  const { focused } = await openPopup("dialog", true)
  expect(focused).toEqual([])
})

test("a menu's control takes focus directly in Safari on a Mac", async () => {
  const { field, focused } = await openPopup("menu")
  expect(focused).toEqual([field])
})

test.each([
  ["Chrome on a Mac", "MacIntel", "Google Inc."],
  ["Safari on an iPhone", "iPhone", "Apple Computer, Inc."],
])(
  "a dialog's control takes focus directly in %s",
  async (_, platform, vendor) => {
    browser(platform, vendor)
    const { field, focused } = await openPopup()
    expect(focused).toEqual([field])
  }
)

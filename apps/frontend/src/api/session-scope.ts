// A scope lasts across token refreshes for the same identity.
let controller = new AbortController()

export function sessionSignal() {
  return controller.signal
}

export function rotateSessionScope() {
  const previous = controller
  controller = new AbortController()
  previous.abort()
  return controller.signal
}

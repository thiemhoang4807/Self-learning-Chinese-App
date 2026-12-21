// Freeze the namespace for the lifetime of a tab. A late request cannot write
// one learner's result into the next learner's local cache.
export const accountKey = 'hoc-trung.account'
export const learner = (() => {
  try { return import.meta.env?.MODE === 'browser' ? localStorage.getItem(accountKey) || '' : '' }
  catch { return '' }
})()
export function scoped(key: string, name = learner) {
  return name ? key + ':' + name : key
}
export const practiceKey = 'hoc-trung.rounds.2'
export const dataChanged = 'hoc-trung:changed'
export function changedLocally() {
  if (!learner) return
  localStorage.setItem(scoped('study-dirty'), crypto.randomUUID())
  window.dispatchEvent(new Event(dataChanged))
}

// Hands a finished file over. In the installed app the computer asks where it goes; in a browser it lands in the downloads.
// Gives back the name the file got, or null when the person closed that window without saving.
const app = globalThis.__TAURI_INTERNALS__
export const installed = !!app
/** On the website, on a computer: there is an app to install. */
export const forComputer = !app && matchMedia('(hover: hover) and (pointer: fine)').matches && /Windows NT|Macintosh|Linux/.test(navigator.userAgent) && !/Android|Mobile/.test(navigator.userAgent)
export async function give(blob, name) {
  if (app) return app.invoke('save_file', new Uint8Array(await blob.arrayBuffer()), { headers: { name: encodeURIComponent(name) } })
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name })
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000)
  return name
}
/** Tells the window of the installed app if something is not saved yet, so closing it asks first. */
export const unsaved = (yes) => { app?.invoke('unsaved', { yes }).catch(() => {}) }

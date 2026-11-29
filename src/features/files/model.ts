export function breadcrumbs(root: string, path: string): { name: string; path: string }[] {
  const separator = root.includes('\\') ? '\\' : '/'
  const last = (p: string) => p.split(separator).filter(Boolean).pop() ?? p
  const crumbs = [{ name: last(root), path: root }]
  let current = root.endsWith(separator) ? root.slice(0, -1) : root
  for (const part of path.slice(root.length).split(separator).filter(Boolean)) {
    current += separator + part
    crumbs.push({ name: part, path: current })
  }
  return crumbs
}

/** Entries in the Windows Recent folder are shortcuts; hide the extension there. */
export const displayName = (name: string, recent: boolean) =>
  recent ? name.replace(/\.lnk$/i, '') : name

export const isImageName = (name: string) => /\.(png|jpe?g|gif|bmp|webp)$/i.test(name)

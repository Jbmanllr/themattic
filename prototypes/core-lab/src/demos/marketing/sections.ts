export function showSection(section: string) {
  document.getElementById("acme-" + section)?.scrollIntoView({ block: "start" })
}

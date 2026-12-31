// The icon opens one page of results for each source tab. Nothing is kept here,
// so it does not matter when Chrome puts the worker to sleep.
const page = chrome.runtime.getURL("index.html");
const sourceOf = (url) => (url?.startsWith(page + "#") ? Number(url.slice(page.length + 1)) : null);

chrome.action.onClicked.addListener(async (tab) => {
  const source = sourceOf(tab.url) ?? tab.id;
  const open = await chrome.runtime.getContexts({ contextTypes: ["TAB"] });
  const panel = open.find((context) => sourceOf(context.documentUrl) === source);
  if (!panel) return chrome.tabs.create({ url: `${page}#${source}`, index: tab.index + 1 });
  // The click renewed the access to the source tab.
  await chrome.tabs.update(panel.tabId, { active: true });
  await chrome.windows.update(panel.windowId, { focused: true });
  await chrome.runtime.sendMessage({ type: "axo-open", tabId: source }).catch(() => {});
});

// A page of results that takes pictures names its temporary tab here. When the page
// disappears in the middle, the tab is closed for it. Its messages keep this alive.
chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== "axo-previews") return;
  const tabs = new Set();
  port.onMessage.addListener(({ opened, closed }) => {
    if (opened) tabs.add(opened);
    tabs.delete(closed);
  });
  port.onDisconnect.addListener(() => {
    for (const id of tabs) chrome.tabs.remove(id).catch(() => {});
  });
});

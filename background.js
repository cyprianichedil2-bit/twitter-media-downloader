chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type !== "download") return;
  // saveAs: true => ouvre la boîte de dialogue pour choisir l'emplacement
  chrome.downloads.download(
    { url: msg.url, filename: msg.filename, saveAs: true },
    (id) => sendResponse({ ok: !chrome.runtime.lastError, id, error: chrome.runtime.lastError?.message })
  );
  return true;
});

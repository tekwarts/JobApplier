(() => {
  async function request(message) {
    switch (message.type) {
      case 'resume:list': return ApplyKitResumeStore.list();
      case 'resume:save': return ApplyKitResumeStore.save(message.resume);
      case 'resume:download': return ApplyKitResumeStore.get(message.id);
      // The account's backup copy goes too (extension/sync.js); signed out, the background just notes the id.
      case 'resume:delete': await ApplyKitResumeStore.remove(message.id); globalThis.chrome?.runtime?.sendMessage?.({ type: 'account:forget-resume', id: message.id }).catch(() => {}); return;
    }
    if (!globalThis.chrome?.runtime?.id) throw new Error('Open JobFiller using its extension icon. If you just reloaded it, close and reopen this window.');
    let response;
    try { response = await chrome.runtime.sendMessage(message); }
    catch (error) { throw new Error(`JobFiller could not contact its background worker. Reload JobFiller at chrome://extensions and reopen its window. Details: ${error.message}`); }
    if (!response) throw new Error('JobFiller’s background worker did not reply. Reload JobFiller at chrome://extensions, then close and reopen the management page and popup.');
    if (response.ok !== true) throw new Error(response.error || `JobFiller could not complete ${message.type}. Reload the extension if this page was open during an update.`);
    return response.result;
  }
  globalThis.ApplyKitClient = { request };
})();

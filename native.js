/* Android bridge (Capacitor). Inactive in the browser. */
(function () {
  const C = window.Capacitor; if (!C || !C.isNativePlatform || !C.isNativePlatform()) return;
  const P = C.Plugins;
  async function writeTemp(name, base64) {
    const safe = name.replace(/[^\w.\- ]+/g, '_');
    const r = await P.Filesystem.writeFile({ path: 'hub/' + safe, data: base64, directory: 'CACHE', recursive: true });
    return r.uri;
  }
  window.HubNative = {
    async openFile(name, mime, base64) { const uri = await writeTemp(name, base64); await P.FileOpener.open({ filePath: uri, contentType: mime || 'application/octet-stream' }); },
    async shareFile(name, mime, base64) { const uri = await writeTemp(name, base64); await P.Share.share({ title: name, files: [uri], dialogTitle: 'Envoyer ' + name }); },
    async schedule(list) {
      const perm = await P.LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') { const r = await P.LocalNotifications.requestPermissions(); if (r.display !== 'granted') return; }
      const pend = await P.LocalNotifications.getPending();
      if (pend.notifications.length) await P.LocalNotifications.cancel({ notifications: pend.notifications.map(n => ({ id: n.id })) });
      if (!list.length) return;
      await P.LocalNotifications.schedule({ notifications: list.map(n => ({ id: n.id, title: n.title, body: n.body, schedule: { at: n.at, allowWhileIdle: true }, smallIcon: 'ic_stat_hub' })) });
    }
  };
  if (P.App) {
    P.App.addListener('resume', () => { if (window.hubResume) window.hubResume(); });
    P.App.addListener('backButton', ({ canGoBack }) => { if (window.hubBack && window.hubBack()) return; if (canGoBack || location.hash.length > 2) history.back(); else P.App.exitApp(); });
  }
})();

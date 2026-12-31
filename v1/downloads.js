(() => {
  let active = false;
  let session;
  const api = '/api/storage/download-';

  async function loadWidget() {
    if (window.turnstile) return window.turnstile;
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    await new Promise((resolve, reject) => {
      function done() {
        clearTimeout(timeout);
        script.onload = script.onerror = null;
        if (window.turnstile) resolve();
        else { script.remove(); reject(new Error('验证组件加载失败')); }
      }
      const timeout = setTimeout(done, 15000);
      script.onload = script.onerror = done;
      document.head.append(script);
    });
    return window.turnstile;
  }

  async function download(url) {
    const dialog = document.createElement('dialog');
    dialog.setAttribute('aria-label', '下载验证');
    dialog.style.cssText = 'margin:auto;border:1px solid #8886;border-radius:16px;padding:20px;max-width:94vw;color-scheme:light dark;background:Canvas;color:CanvasText;box-shadow:0 6px 40px #0003';
    dialog.innerHTML = `<strong>下载验证</strong><p role="status" style="margin:12px 0"></p><div></div>
      <form method="dialog" style="text-align:right;margin-top:14px">
      <button type="button" hidden>重试</button> <button>取消</button></form>`;
    const status = dialog.querySelector('p');
    const mount = dialog.querySelector('div');
    const retry = dialog.querySelector('button');
    for (const button of dialog.querySelectorAll('button')) {
      button.style.cssText = 'cursor:pointer;padding:6px 14px;border-radius:12px;background:#8882;color:inherit';
    }
    let controller, widget;
    function clear() {
      controller?.abort();
      if (widget != null) window.turnstile.remove(widget);
      widget = undefined;
      mount.replaceChildren();
    }
    dialog.onclose = () => { clear(); dialog.remove(); active = false; };
    document.body.append(dialog);
    dialog.showModal();

    async function attempt() {
      clear();
      controller = new AbortController();
      const { signal } = controller;
      retry.hidden = true;
      status.textContent = '正在加载安全验证…';
      function fail() {
        if (signal.aborted) return;
        clear();
        status.textContent = '验证或下载失败，请重试。';
        retry.hidden = false;
      }
      async function save() {
        status.textContent = '正在下载…';
        const response = await fetch(url, { signal, cache: 'no-store', redirect: 'error',
          headers: { 'x-download-session': session.session } });
        if (!response.ok) { session = null; throw new Error('Download failed'); }
        const blob = await response.blob();
        if (signal.aborted || !dialog.open) return;
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = url.searchParams.get('download') || url.pathname.split('/').pop();
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 30000);
        dialog.close();
      }
      try {
        if (session?.expiresAt > Date.now() + 5000) return await save();
        const config = await (await fetch(api + 'config', { signal, cache: 'no-store' })).json();
        if (!config.enabled || !config.siteKey) throw new Error('Missing site key');
        const turnstile = await loadWidget();
        if (signal.aborted) return;
        status.textContent = '请完成安全验证以下载此文件。';
        widget = turnstile.render(mount, {
          sitekey: config.siteKey, appearance: 'always', theme: 'auto',
          size: window.innerWidth < 370 ? 'compact' : 'normal',
          'timeout-callback': fail, 'error-callback': fail, 'expired-callback': fail,
          async callback(token) {
            if (signal.aborted) return;
            try {
              const response = await fetch(api + 'verify', { method: 'POST', signal,
                headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) });
              if (!response.ok) throw new Error('Verification failed');
              const result = await response.json();
              if (signal.aborted) return;
              if (!result.session) throw new Error('Missing download session');
              session = result;
              await save();
            } catch { fail(); }
          },
        });
      } catch { fail(); }
    }
    retry.onclick = attempt;
    await attempt();
  }

  document.addEventListener('click', event => {
    const link = event.target.closest?.('a[href]');
    if (!link) return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin || !url.pathname.startsWith('/api/blob/images/attachments/')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (active) return;
    active = true;
    download(url).catch(() => { active = false; });
  }, true);
})();

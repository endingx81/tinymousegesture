class SearchModifier {
    constructor() {
      this.prefix = '';
      this.initialize();
    }
  
    async initialize() {
      try {
        const data = await chrome.storage.local.get('searchPrefix');
        this.prefix = data.searchPrefix || '';
        this.setupMessageListener();
      } catch (error) {
        console.error('검색 접두어 초기화 오류:', error);
      }
    }
  
    setupMessageListener() {
      chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
        if (request.action === 'updateSearchPrefix') {
          this.prefix = request.prefix;
        } else if (request.action === 'getCurrentSelection') {
          sendResponse({ selectedText: window.getSelection().toString().trim() });
        } else if (request.action === 'showBase64Result') {
          this.displayBase64Result(request);
        }
        return true;
      });
    }

    displayBase64Result(data) {
      const existing = document.getElementById('__tmg_base64_modal');
      if (existing) existing.remove();

      if (!data.success) {
        const toast = document.createElement('div');
        toast.id = '__tmg_base64_modal';
        toast.style.cssText = 'position:fixed;top:24px;right:24px;z-index:2147483647;background:#d93025;color:#fff;padding:10px 16px;border-radius:8px;font-size:13px;font-weight:500;box-shadow:0 4px 16px rgba(0,0,0,0.2);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;transition:opacity 0.3s;';
        toast.textContent = data.error || 'Base64 디코딩 실패';
        document.body.appendChild(toast);
        setTimeout(() => {
          toast.style.opacity = '0';
          setTimeout(() => toast.remove(), 300);
        }, 3000);
        return;
      }

      if (data.decoded) {
        try {
          navigator.clipboard.writeText(data.decoded).catch(() => {});
        } catch(e) {}
      }

      const modal = document.createElement('div');
      modal.id = '__tmg_base64_modal';
      modal.style.cssText = 'position:fixed;top:20px;right:20px;z-index:2147483647;background:#ffffff;border:1px solid #dadce0;border-radius:10px;box-shadow:0 6px 24px rgba(0,0,0,0.18);padding:14px 16px;min-width:320px;max-width:440px;box-sizing:border-box;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:#202124;';

      const trimmed = (data.decoded || '').trim();
      const isUrl = data.isUrl || /^(https?:\/\/|magnet:\?)/i.test(trimmed);
      const isMagnet = trimmed.startsWith('magnet:');

      modal.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <div style="display:flex;align-items:center;gap:6px;font-size:13px;font-weight:600;color:#1a73e8;">
            <span style="font-size:15px;">🔤</span> Base64 → 텍스트 (디코딩)
          </div>
          <button id="__tmg_b64_close" style="background:none;border:none;font-size:18px;cursor:pointer;color:#5f6368;padding:0 4px;line-height:1;" title="닫기 (Esc)">✕</button>
        </div>
        <div style="margin-bottom:8px;">
          <textarea id="__tmg_b64_text" readonly rows="3" style="width:100%;box-sizing:border-box;padding:8px;border:1px solid #dadce0;border-radius:6px;font-size:12px;line-height:1.45;color:#202124;background:#f8f9fa;font-family:Consolas,Monaco,monospace;resize:vertical;outline:none;max-height:200px;min-height:54px;"></textarea>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span id="__tmg_b64_status" style="font-size:11px;color:#188038;font-weight:500;">✓ 클립보드에 복사됨</span>
          <div style="display:flex;gap:6px;">
            <button id="__tmg_b64_copy" style="padding:5px 12px;font-size:12px;font-weight:500;border:1px solid #dadce0;border-radius:4px;background:#fff;color:#3c4043;cursor:pointer;">복사</button>
            ${isUrl ? `<button id="__tmg_b64_open" style="padding:5px 12px;font-size:12px;font-weight:500;border:none;border-radius:4px;background:#1a73e8;color:#fff;cursor:pointer;">${isMagnet ? '마그넷 열기' : '새 탭에서 열기'}</button>` : ''}
          </div>
        </div>
      `;

      document.body.appendChild(modal);

      const textarea = modal.querySelector('#__tmg_b64_text');
      if (textarea) textarea.value = data.decoded;

      const closeBtn = modal.querySelector('#__tmg_b64_close');
      const copyBtn = modal.querySelector('#__tmg_b64_copy');
      const openBtn = modal.querySelector('#__tmg_b64_open');
      const statusSpan = modal.querySelector('#__tmg_b64_status');

      let autoCloseTimer = setTimeout(() => {
        if (modal.parentElement) modal.remove();
      }, 12000);

      modal.addEventListener('mouseenter', () => clearTimeout(autoCloseTimer));
      modal.addEventListener('mouseleave', () => {
        clearTimeout(autoCloseTimer);
        autoCloseTimer = setTimeout(() => {
          if (modal.parentElement) modal.remove();
        }, 6000);
      });

      if (closeBtn) {
        closeBtn.addEventListener('click', () => {
          clearTimeout(autoCloseTimer);
          modal.remove();
        });
      }

      if (copyBtn) {
        copyBtn.addEventListener('click', () => {
          try {
            navigator.clipboard.writeText(data.decoded).then(() => {
              if (statusSpan) statusSpan.textContent = '✓ 복사 완료!';
              setTimeout(() => {
                if (statusSpan) statusSpan.textContent = '✓ 클립보드에 복사됨';
              }, 2000);
            });
          } catch(e) {}
        });
      }

      if (openBtn) {
        openBtn.addEventListener('click', () => {
          const targetUrl = data.decoded.trim();
          if (isMagnet) {
            window.location.href = targetUrl;
          } else {
            window.open(targetUrl, '_blank');
          }
        });
      }

      const escListener = (e) => {
        if (e.key === 'Escape') {
          clearTimeout(autoCloseTimer);
          if (modal.parentElement) modal.remove();
          document.removeEventListener('keydown', escListener);
        }
      };
      document.addEventListener('keydown', escListener);
    }
}

new SearchModifier();
import { messages } from './i18n/messages.js';
import { getMessage } from './i18n/messages.js';

class BackgroundManager {
  constructor() {
    this.tabUnblockState = new Map();
    this.currentState = {
      isAdBlockerEnabled: true
    };
    this.openerTabSpamTracker = new Map();
    this.flaggedAdTabs = new Map();
    this.currentPrefix = '';
    console.log('BackgroundManager 생성자 실행, currentPrefix 초기화:', this.currentPrefix);
    this.setupListeners();
    chrome.contextMenus.removeAll(() => { // 기존 메뉴 제거 후 재생성 보장
      this.setupContextMenus();
    });
    this.setupMessageListeners();
    this.updateIcon(false);
    this.setupTabListeners();
    this.loadSettings();  // 저장된 설정 불러오기
    this.setupDCInsideRedirect(); // 디시인사이드 리다이렉트 설정
  }

  updateIcon(isActive) {
    const iconPaths = isActive
      ? {
          "16": "icons/icon_active_16.png",
          "48": "icons/icon_active_48.png",
          "128": "icons/icon_active_128.png"
        }
      : {
          "16": "icons/icon16.png",
          "48": "icons/icon48.png",
          "128": "icons/icon128.png"
        };
    chrome.action.setIcon({ path: iconPaths });
  }

  setupListeners() {
    chrome.storage.local.get(['searchPrefix', 'isAdBlockerEnabled']).then(data => {
      console.log('스토리지에서 설정 가져옴:', data);
      this.currentPrefix = data.searchPrefix || '';
      this.currentState.isAdBlockerEnabled = data.isAdBlockerEnabled !== false;
      console.log('currentPrefix 설정됨:', this.currentPrefix);
      this.updateContextMenu(); // 메뉴 생성 후 업데이트 호출
    });

    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      if (request.action === 'updateState') {
        console.warn("Received deprecated 'updateState' message.");
      } else if (request.action === 'updateSearchPrefix') {
        console.log('백그라운드에서 접두어 업데이트 요청 수신:', request.prefix);
        this.currentPrefix = request.prefix;
        this.updateContextMenu();
      } else if (request.action === 'toggleUnblock') {
        const tabId = request.tabId ?? sender.tab?.id;
        this.setTabUnblockState(tabId, request.state);
        sendResponse({ newState: this.getTabUnblockState(tabId) });
      } else if (request.action === 'getUnblockState') {
        const tabId = request.tabId ?? sender.tab?.id;
        sendResponse({ isUnblocked: this.getTabUnblockState(tabId) });
      } else if (request.action === 'updateSkipTime') {
        chrome.storage.local.set({ youtubeSkipTime: request.skipTime });
        sendResponse({status: "ok"});
      } else if (request.action === 'updateTwitterSkipTime') {
        chrome.storage.local.set({ twitterSkipTime: request.skipTime });
        sendResponse({status: "ok"});
      } else if (request.action === 'toggleAdBlocker') {
        this.currentState.isAdBlockerEnabled = request.state;
        chrome.storage.local.set({ isAdBlockerEnabled: this.currentState.isAdBlockerEnabled });
        sendResponse({status: "ok"});
      }
      return true;
    });

    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local') {
        if (changes.searchPrefix) {
          console.log('접두어 변경 감지:', changes.searchPrefix);
          this.currentPrefix = changes.searchPrefix.newValue;
          this.updateContextMenu();
        }
        
        if (changes.isAdBlockerEnabled) {
          console.log('광고차단 상태 변경 감지:', changes.isAdBlockerEnabled);
          this.currentState.isAdBlockerEnabled = changes.isAdBlockerEnabled.newValue;
        }
      }
    });
  }

  setupContextMenus() {
    chrome.contextMenus.create({
      id: 'searchParent',
      title: getMessage('searchContextMenuTitle'),
      contexts: ['selection']
    }, () => {
      if (chrome.runtime.lastError) {
        console.error("Parent context menu creation failed: ", chrome.runtime.lastError.message);
        return;
      }
      chrome.contextMenus.create({
        id: 'searchWithPrefix',
        title: getMessage('searchWithPrefixDefaultLabel', '%s'),
        contexts: ['selection'],
        parentId: 'searchParent'
      }, () => {
          if (chrome.runtime.lastError) {
            console.error("searchWithPrefix context menu creation failed: ", chrome.runtime.lastError.message);
          } else {
              this.updateContextMenu();
          }
      });

      chrome.contextMenus.create({
        id: 'searchSubtitleCat',
        title: getMessage('searchOnSubtitleCat', '%s'),
        contexts: ['selection'],
        parentId: 'searchParent'
      }, () => {
          if (chrome.runtime.lastError) {
              console.error("searchSubtitleCat context menu creation failed: ", chrome.runtime.lastError.message);
          }
      });

      chrome.contextMenus.create({
        id: 'searchGoogleRemove',
        title: getMessage('searchGoogleRemoveLabel', '%s'),
        contexts: ['selection'],
        parentId: 'searchParent'
      }, () => {
          if (chrome.runtime.lastError) {
              console.error("searchGoogleRemove context menu creation failed: ", chrome.runtime.lastError.message);
          }
      });

      // Supjav 검색 메뉴 추가
      chrome.contextMenus.create({
        id: 'searchSupjav',
        title: getMessage('searchOnSupjav', '%s'),
        contexts: ['selection'],
        parentId: 'searchParent'
      }, () => {
          if (chrome.runtime.lastError) {
              console.error("searchSupjav context menu creation failed: ", chrome.runtime.lastError.message);
          }
      });

      // JAVHD 검색 메뉴 추가
      chrome.contextMenus.create({
        id: 'searchJavHD',
        title: getMessage('searchOnJavHD', '%s'),
        contexts: ['selection'],
        parentId: 'searchParent'
      }, () => {
          if (chrome.runtime.lastError) {
              console.error("searchJavHD context menu creation failed: ", chrome.runtime.lastError.message);
          }
      });
    });

    // Base64 디코딩 메뉴 추가
    chrome.contextMenus.create({
      id: 'base64Decode',
      title: getMessage('base64DecodeMenuTitle'),
      contexts: ['selection']
    }, () => {
      if (chrome.runtime.lastError) {
        console.error("base64Decode context menu creation failed: ", chrome.runtime.lastError.message);
      }
    });

    if (!chrome.contextMenus.onClicked.hasListener(this.handleContextMenuClick)) {
        chrome.contextMenus.onClicked.addListener(this.handleContextMenuClick.bind(this));
    }
  }

  decodeBase64(input) {
    if (!input || typeof input !== 'string') return null;
    let cleaned = input.trim().replace(/\s+/g, '');
    if (!cleaned) return null;
    try {
      cleaned = decodeURIComponent(cleaned);
    } catch(e) {}
    const commaIdx = cleaned.indexOf(',');
    if (cleaned.startsWith('data:') && commaIdx !== -1) {
      cleaned = cleaned.slice(commaIdx + 1);
    }
    cleaned = cleaned.replace(/-/g, '+').replace(/_/g, '/');
    while (cleaned.length % 4 !== 0) cleaned += '=';
    try {
      const binStr = atob(cleaned);
      const bytes = Uint8Array.from(binStr, c => c.charCodeAt(0));
      return new TextDecoder('utf-8').decode(bytes);
    } catch (e) {
      try { return atob(cleaned); } catch (err) { return null; }
    }
  }

  handleBase64Decode(selectionText, tab) {
    const decoded = this.decodeBase64(selectionText);
    const isUrl = decoded ? /^(https?:\/\/|magnet:\?)/i.test(decoded.trim()) : false;

    if (!decoded) {
      if (tab && tab.id) {
        chrome.tabs.sendMessage(tab.id, {
          action: 'showBase64Result',
          success: false,
          error: getMessage('base64Invalid')
        }).catch(() => {});
      }
      return;
    }

    if (tab && tab.id) {
      chrome.tabs.sendMessage(tab.id, {
        action: 'showBase64Result',
        success: true,
        original: selectionText,
        decoded: decoded,
        isUrl: isUrl
      }).catch((err) => {
        // Fallback for pages where content script cannot run (e.g. chrome://)
        if (isUrl && /^https?:\/\//i.test(decoded.trim())) {
          chrome.tabs.create({ url: decoded.trim() });
        }
      });
    }
  }

  handleContextMenuClick(info, tab) {
    if (!info.selectionText) return;

    if (info.menuItemId === 'base64Decode') {
      this.handleBase64Decode(info.selectionText, tab);
    } else if (info.menuItemId === 'searchWithPrefix') {
      this.handlePrefixSearch(info.selectionText);
    } else if (info.menuItemId === 'searchSubtitleCat') {
      const searchUrl = `https://www.subtitlecat.com/index.php?search=${encodeURIComponent(info.selectionText)}`;
      chrome.tabs.create({ url: searchUrl });
    } else if (info.menuItemId === 'searchGoogleRemove') {
      const searchQuery = `uncensored ${info.selectionText}`;
      const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(searchQuery)}`;
      chrome.tabs.create({ url: searchUrl });
    } else if (info.menuItemId === 'searchSupjav') {
      const searchUrl = `https://supjav.com/?s=${encodeURIComponent(info.selectionText)}`;
      const subtitleUrl = `https://www.subtitlecat.com/index.php?search=${encodeURIComponent(info.selectionText)}`;
      chrome.tabs.create({ url: searchUrl });
      chrome.tabs.create({ url: subtitleUrl });
    } else if (info.menuItemId === 'searchJavHD') {
      const searchUrl = `https://www.javhdporn.net/search/${encodeURIComponent(info.selectionText)}/`;
      const subtitleUrl = `https://www.subtitlecat.com/index.php?search=${encodeURIComponent(info.selectionText)}`;
      chrome.tabs.create({ url: searchUrl });
      chrome.tabs.create({ url: subtitleUrl });
    }
  }

  setupMessageListeners() {
  }

  setupTabListeners() {
    const BLOCKED_AD_KEYWORDS = [
      'stripchat', 'stripchatgirls', 'chaturbate', 'livejasmin', 'biotrck', 'trafficjunky',
      'sivycafybemude', 'pemsrv', 'magsrv', '378ed00341',
      'adskeeper', 'ad-maven', 'admaven', 'kilojaya', 'satisfiednews',
      'gullible-thanks', 'tsyndicate', 'alfalfaemployeeresource', 'few-politics',
      'waqool', 'rmhfrtnd', 'wpadmngr', 'mqy60aa7.shop', 'popads', 'popcash',
      'propellerads', 'adsterra', 'exoclick', 'hilltopads', 'monetag', 'clickadu',
      'yadro', 'adclick', 'vidoomy', 'clickaine', 'richpush', 'clickguard',
      'zeroredirect', 'adrevenue', 'adsupply', 'adcolony', 'taboola', 'outbrain',
      'bet365', '1xbet', 'casinogames'
    ];

    const isAdUrl = (url) => {
      if (!url) return false;
      const lower = url.toLowerCase();
      return BLOCKED_AD_KEYWORDS.some(k => lower.includes(k));
    };

    chrome.tabs.onActivated.addListener((activeInfo) => {
      this.updateIcon(this.getTabUnblockState(activeInfo.tabId));
    });

    // 새 탭 생성 감시: 광고 및 중복 팝언더 탭 즉시 차단
    chrome.tabs.onCreated.addListener((tab) => {
      if (this.currentState.isAdBlockerEnabled === false) return;

      const url = tab.pendingUrl || tab.url || '';
      if (isAdUrl(url)) {
        console.warn('[Background] 악성 광고 탭 생성 차단:', tab.id, url);
        chrome.tabs.remove(tab.id).catch(() => {});
        return;
      }

      if (tab.openerTabId) {
        const now = Date.now();
        const history = this.openerTabSpamTracker.get(tab.openerTabId) || [];
        const recent = history.filter(item => now - item.time < 1200);
        recent.push({ tabId: tab.id, time: now, url });
        this.openerTabSpamTracker.set(tab.openerTabId, recent);

        // 동일 오프너 탭에서 1.2초 내 2번째 이상의 탭이 생성된 경우 (다중 광고 탭 팝언더)
        if (recent.length >= 2) {
          console.warn('[Background] 중복 팝언더 탭 의심 플래그 설정:', tab.id, url);
          this.flaggedAdTabs.set(tab.id, { openerTabId: tab.openerTabId, time: now });
        }
      }
    });

    // 탭 URL 변경 감시 (리디렉션 추적 차단)
    chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
      if (this.currentState.isAdBlockerEnabled === false) return;

      const url = changeInfo.url || tab.url || '';
      if (isAdUrl(url)) {
        console.warn('[Background] 리디렉션된 광고 탭 즉각 닫기:', tabId, url);
        chrome.tabs.remove(tabId).catch(() => {});
        this.flaggedAdTabs.delete(tabId);
        return;
      }

      // 플래그된 중복 팝언더 탭이 광고성 외부 도메인으로 네비게이션 시 닫기
      if (this.flaggedAdTabs.has(tabId) && changeInfo.url) {
        const flagInfo = this.flaggedAdTabs.get(tabId);
        if (Date.now() - flagInfo.time < 5000) {
          if (isAdUrl(changeInfo.url)) {
            console.warn('[Background] 팝언더 광고 탭 종료:', tabId, changeInfo.url);
            chrome.tabs.remove(tabId).catch(() => {});
            this.flaggedAdTabs.delete(tabId);
          }
        } else {
          this.flaggedAdTabs.delete(tabId);
        }
      }
    });

    chrome.tabs.onRemoved.addListener((tabId) => {
      this.tabUnblockState.delete(tabId);
      this.openerTabSpamTracker.delete(tabId);
      this.flaggedAdTabs.delete(tabId);
    });
  }

  getTabUnblockState(tabId) {
    if (!tabId) return false;
    return this.tabUnblockState.get(tabId) || false;
  }

  async setTabUnblockState(tabId, isUnblocked) {
    if (!tabId) return;

    this.tabUnblockState.set(tabId, !!isUnblocked);

    const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (activeTab?.id === tabId) {
      this.updateIcon(!!isUnblocked);
    }

    chrome.tabs.sendMessage(tabId, {
      action: 'toggleUnblock',
      state: !!isUnblocked
    }).catch(() => {});

    chrome.runtime.sendMessage({
      action: 'updatePopupState',
      isUnblocked: !!isUnblocked
    }).catch(() => {});
  }
  
  // 저장된 설정 불러오기
  async loadSettings() {
    try {
      const data = await chrome.storage.local.get(['isAdBlockerEnabled']);
      this.currentState.isAdBlockerEnabled = data.isAdBlockerEnabled !== false;
      console.log('설정 불러오기 완료:', this.currentState);
    } catch (error) {
      console.error('설정 불러오기 오류:', error);
    }
  }

  async handlePrefixSearch(text) {
    try {
      const data = await chrome.storage.local.get('searchPrefix');
      const prefix = data.searchPrefix || '';
      console.log('검색 접두어:', prefix);
      console.log('선택 텍스트:', text);
      const query = prefix ? `${prefix} ${text}` : text;
      console.log('최종 검색 쿼리:', query);
      const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
      chrome.tabs.create({ url: searchUrl });
    } catch (error) {
      console.error('검색 처리 오류:', error);
    }
  }

  updateContextMenu() {
    chrome.storage.local.get('searchPrefix', (data) => {
        const prefix = data.searchPrefix || '';
        console.log('컨텍스트 메뉴 업데이트 시 접두어:', prefix);
        let title;
        if (prefix) {
            title = getMessage('searchWithPrefixLabel', [prefix, '"%s"']);
        } else {
            title = getMessage('searchWithPrefixDefaultLabel', '"%s"');
        }
        console.log('메뉴 타이틀:', title);

        chrome.contextMenus.update('searchWithPrefix', {
            title: title
        }, () => {
            if (chrome.runtime.lastError) {
                 console.warn("컨텍스트 메뉴 업데이트 실패(searchWithPrefix):", chrome.runtime.lastError.message);
            } else {
                 console.log('searchWithPrefix 메뉴 업데이트 성공');
            }
        });

         chrome.contextMenus.update('searchSubtitleCat', {
            title: getMessage('searchOnSubtitleCat', '"%s"')
        }, () => {
            if (chrome.runtime.lastError) {
                 console.warn("컨텍스트 메뉴 업데이트 실패(searchSubtitleCat):", chrome.runtime.lastError.message);
            }
        });

        chrome.contextMenus.update('searchGoogleRemove', {
           title: getMessage('searchGoogleRemoveLabel', '"%s"')
        }, () => {
           if (chrome.runtime.lastError) {
                console.warn("컨텍스트 메뉴 업데이트 실패(searchGoogleRemove):", chrome.runtime.lastError.message);
           }
        });

        // Supjav 메뉴 업데이트
        chrome.contextMenus.update('searchSupjav', {
           title: getMessage('searchOnSupjav', '"%s"')
        }, () => {
           if (chrome.runtime.lastError) {
                console.warn("컨텍스트 메뉴 업데이트 실패(searchSupjav):", chrome.runtime.lastError.message);
           }
        });

        // JAVHD 메뉴 업데이트
        chrome.contextMenus.update('searchJavHD', {
           title: getMessage('searchOnJavHD', '"%s"')
        }, () => {
           if (chrome.runtime.lastError) {
                console.warn("컨텍스트 메뉴 업데이트 실패(searchJavHD):", chrome.runtime.lastError.message);
           }
        });
    });
  }

  // 디시인사이드 URL 리다이렉트 설정
  async setupDCInsideRedirect() {
    console.log('디시인사이드 declarativeNetRequest 설정 시작');
    
    // 초기 설정 확인 및 규칙 적용
    await this.updateDCRedirectRules();
    
    // 설정 변경 감지
    chrome.storage.onChanged.addListener(async (changes, area) => {
      if (area === 'local' && changes.dcRedirectEnabled) {
        console.log('디시인사이드 리다이렉트 설정 변경:', changes.dcRedirectEnabled.newValue);
        await this.updateDCRedirectRules();
      }
    });
  }

  async updateDCRedirectRules() {
    try {
      // 현재 설정 확인
      const data = await chrome.storage.local.get('dcRedirectEnabled');
      const isEnabled = data.dcRedirectEnabled !== false; // 기본값 true
      
      console.log('디시인사이드 리다이렉트 규칙 업데이트, 활성화:', isEnabled);
      
      if (isEnabled) {
        // 규칙 활성화
        await chrome.declarativeNetRequest.updateEnabledRulesets({
          enableRulesetIds: ['dcInside_redirect']
        });
        console.log('디시인사이드 리다이렉트 규칙 활성화됨');
      } else {
        // 규칙 비활성화
        await chrome.declarativeNetRequest.updateEnabledRulesets({
          disableRulesetIds: ['dcInside_redirect']
        });
        console.log('디시인사이드 리다이렉트 규칙 비활성화됨');
      }
    } catch (error) {
      console.error('디시인사이드 리다이렉트 규칙 업데이트 오류:', error);
    }
  }
}

new BackgroundManager();
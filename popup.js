import { getMessage } from './i18n/messages.js';

class PopupManager {
  constructor() {
    this.toggleSwitch = null;
    this.searchPrefix = null;
    this.saveButton = null;
    this.skipTimeInput = null;
    this.skipTimeSaveButton = null;
    this.twitterSkipTimeInput = null;
    this.twitterSkipTimeSaveButton = null;
    this.adBlockerToggle = null;
    this.dcRedirectToggle = null;
    this.base64Input = null;
    this.base64DecodeBtn = null;
    this.base64ResultArea = null;
    this.base64Output = null;
    this.base64Status = null;
    this.base64CopyBtn = null;
    this.base64OpenBtn = null;
    this.lastSavedPrefix = '';
    this.lastSavedSkipTime = 5;
    this.lastSavedTwitterSkipTime = 10;
    this.isAdBlockerEnabled = false;
    this.isDCRedirectEnabled = true;
    this.POPUP_CLOSE_DELAY = 500;

    // DOM이 로드된 후 초기화
    document.addEventListener('DOMContentLoaded', () => {
      this.toggleSwitch = document.getElementById('toggleSwitch');
      this.searchPrefix = document.getElementById('searchPrefix');
      this.saveButton = document.getElementById('saveButton');
      this.skipTimeInput = document.getElementById('skipTimeInput');
      this.skipTimeSaveButton = document.getElementById('skipTimeSaveButton');
      this.twitterSkipTimeInput = document.getElementById('twitterSkipTimeInput');
      this.twitterSkipTimeSaveButton = document.getElementById('twitterSkipTimeSaveButton');
      this.adBlockerToggle = document.getElementById('adBlockerToggle');
      this.dcRedirectToggle = document.getElementById('dcRedirectToggle');
      this.base64Input = document.getElementById('base64Input');
      this.base64DecodeBtn = document.getElementById('base64DecodeBtn');
      this.base64ResultArea = document.getElementById('base64ResultArea');
      this.base64Output = document.getElementById('base64Output');
      this.base64Status = document.getElementById('base64Status');
      this.base64CopyBtn = document.getElementById('base64CopyBtn');
      this.base64OpenBtn = document.getElementById('base64OpenBtn');
      
      if (!this.toggleSwitch || !this.searchPrefix || !this.saveButton || 
          !this.skipTimeInput || !this.skipTimeSaveButton || 
          !this.twitterSkipTimeInput || !this.twitterSkipTimeSaveButton ||
          !this.adBlockerToggle || !this.dcRedirectToggle) {
        console.error('필수 UI 요소를 찾을 수 없습니다.');
        return;
      }

      this.initialize();
    });
  }

  async initialize() {
    try {
      if (!chrome?.runtime?.id) {
        throw new Error('Extension context not available');
      }

      // 1. storage에서 데이터 가져오기
      const storageData = await chrome.storage.local.get(['searchPrefix', 'youtubeSkipTime', 'twitterSkipTime', 'isAdBlockerEnabled', 'dcRedirectEnabled']);

      // 2. 현재 탭의 복사방지 해제 상태 가져오기
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const backgroundState = await chrome.runtime.sendMessage({
        action: 'getUnblockState',
        tabId: tab?.id
      });

      // 3. 데이터를 합쳐 UI 초기화
      this.initializeUI({
          ...storageData, // searchPrefix, youtubeSkipTime, isAdBlockerEnabled, dcRedirectEnabled
          isUnblocked: backgroundState?.isUnblocked || false
      });

      this.setupEventListeners();
      this.setupBackgroundStateListener(); // 백그라운드 상태 변경 리스너 추가

    } catch (error) {
      console.error('초기화 오류:', error);
      // 오류 발생 시 기본값으로 UI 초기화 시도
      this.initializeUI({
        isUnblocked: false,
        searchPrefix: '',
        youtubeSkipTime: 5,
        twitterSkipTime: 10,
        isAdBlockerEnabled: true,
        dcRedirectEnabled: true
      });
      this.setupEventListeners();
    }
  }

  initializeUI(data) {
    try {
      // UI 요소들에 다국어 텍스트 적용
      const elements = {
        'extensionTitle': 'extensionName',
        'copyProtectionText': 'copyProtectionToggle',
        'searchPrefixText': 'searchPrefixPlaceholder',
        'youtubeControlText': 'youtubeControlText',
        'twitterControlText': 'twitterControlText',
        'adBlockerText': 'adBlockerText',
        'dcRedirectText': 'dcRedirectText',
        'bookmarkCleanerTitle': 'bookmarkCleanerTitle',
        'bookmarkCleanerDesc': 'bookmarkCleanerDesc',
        'openBookmarkCleanerBtn': 'bookmarkCleanerOpenBtn',
        'base64DecodeTitle': 'base64DecodeTitle',
        'base64DecodeBtn': 'base64DecodeBtn',
        'base64CopyBtn': 'base64CopyBtn',
        'base64OpenBtn': 'base64OpenBtn'
      };

      Object.entries(elements).forEach(([id, key]) => {
        const element = document.getElementById(id);
        if (!element) {
          console.warn(`Element not found: ${id}`);
          return;
        }
        element.textContent = getMessage(key);
      });

      // 데이터 초기화
      if (this.toggleSwitch) {
        this.toggleSwitch.checked = data.isUnblocked;
      }
      if (this.searchPrefix) {
         this.searchPrefix.value = data.searchPrefix || '';
         this.lastSavedPrefix = data.searchPrefix || '';
      }
      if (this.skipTimeInput) {
          this.skipTimeInput.value = data.youtubeSkipTime || 5;
          this.lastSavedSkipTime = data.youtubeSkipTime || 5;
      }
      if (this.twitterSkipTimeInput) {
          this.twitterSkipTimeInput.value = data.twitterSkipTime || 10;
          this.lastSavedTwitterSkipTime = data.twitterSkipTime || 10;
      }
      if (this.adBlockerToggle) {
          this.adBlockerToggle.checked = data.isAdBlockerEnabled !== false;
          this.isAdBlockerEnabled = data.isAdBlockerEnabled !== false;
      }
      if (this.dcRedirectToggle) {
          this.dcRedirectToggle.checked = data.dcRedirectEnabled !== false; // 기본값 true
          this.isDCRedirectEnabled = data.dcRedirectEnabled !== false;
      }

      // 버튼 텍스트 설정
      if (this.searchPrefix) this.searchPrefix.placeholder = getMessage('searchPrefixPlaceholder');
      if (this.base64Input) this.base64Input.placeholder = getMessage('base64InputPlaceholder');
      if (this.saveButton) this.saveButton.textContent = getMessage('saveButton');
      if (this.skipTimeSaveButton) this.skipTimeSaveButton.textContent = getMessage('saveButton');
      if (this.twitterSkipTimeSaveButton) this.twitterSkipTimeSaveButton.textContent = getMessage('saveButton');

      // 버튼 초기 상태
      if (this.saveButton) this.saveButton.disabled = true;
      if (this.skipTimeSaveButton) this.skipTimeSaveButton.disabled = true;
      if (this.twitterSkipTimeSaveButton) this.twitterSkipTimeSaveButton.disabled = true;
    } catch (error) {
      console.error('UI 초기화 오류:', error);
    }
  }

  setupEventListeners() {
    if (this.toggleSwitch) {
       this.toggleSwitch.addEventListener('change', this.handleToggleChange.bind(this));
    }
    if (this.searchPrefix) {
       this.searchPrefix.addEventListener('input', this.handlePrefixInput.bind(this));
    }
    if (this.saveButton) {
       this.saveButton.addEventListener('click', this.handlePrefixSave.bind(this));
    }
    if (this.skipTimeInput) {
        this.skipTimeInput.addEventListener('input', this.handleSkipTimeInput.bind(this));
    }
    if (this.skipTimeSaveButton) {
        this.skipTimeSaveButton.addEventListener('click', this.handleSkipTimeSave.bind(this));
    }
    if (this.twitterSkipTimeInput) {
        this.twitterSkipTimeInput.addEventListener('input', this.handleTwitterSkipTimeInput.bind(this));
    }
    if (this.twitterSkipTimeSaveButton) {
        this.twitterSkipTimeSaveButton.addEventListener('click', this.handleTwitterSkipTimeSave.bind(this));
    }
    if (this.adBlockerToggle) {
        this.adBlockerToggle.addEventListener('change', this.handleAdBlockerToggle.bind(this));
    }
    if (this.dcRedirectToggle) {
        this.dcRedirectToggle.addEventListener('change', this.handleDCRedirectToggle.bind(this));
    }
    const openCleanerBtn = document.getElementById('openBookmarkCleanerBtn');
    if (openCleanerBtn) {
      openCleanerBtn.addEventListener('click', () => {
        chrome.tabs.create({ url: chrome.runtime.getURL('bookmarkCleaner.html') });
        window.close();
      });
    }
    if (this.base64DecodeBtn) {
      this.base64DecodeBtn.addEventListener('click', this.handleBase64Decode.bind(this));
    }
    if (this.base64Input) {
      this.base64Input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.handleBase64Decode();
        }
      });
    }
    if (this.base64CopyBtn) {
      this.base64CopyBtn.addEventListener('click', this.handleBase64Copy.bind(this));
    }
    if (this.base64OpenBtn) {
      this.base64OpenBtn.addEventListener('click', this.handleBase64Open.bind(this));
    }
  }

  // 백그라운드에서 상태 변경 시 팝업 UI 업데이트 리스너
  async handleAdBlockerToggle(e) {
    try {
      const isEnabled = e.target.checked;
      await chrome.storage.local.set({ isAdBlockerEnabled: isEnabled });
      this.isAdBlockerEnabled = isEnabled;
      
      // 현재 활성화된 탭에 변경된 상태를 알림
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab) {
        chrome.tabs.sendMessage(tab.id, {
          action: 'toggleAdBlocker',
          state: isEnabled
        }).catch(err => {
          // 현재 페이지가 hitomi.la가 아니거나 아직 컨텐츠 스크립트가 로드되지 않았을 수 있음
          console.log('광고차단 토글 메시지 전송 실패:', err);
        });
      }
      
      setTimeout(() => window.close(), 300);
    } catch (error) {
      console.error('광고 차단 상태 변경 오류:', error);
      e.target.checked = !e.target.checked;
    }
  }
  
  setupBackgroundStateListener() {
      chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
          if (request.action === 'updatePopupState' && this.toggleSwitch) {
              // 백그라운드에서 isUnblocked 상태가 변경되었다는 알림을 받으면
              // 팝업의 토글 스위치 상태를 업데이트
              this.toggleSwitch.checked = request.isUnblocked;
          }
          // 다른 메시지에 대한 처리가 필요하면 여기에 추가
          return true; // 비동기 처리가 있을 수 있으므로 true 반환
      });
  }

  handlePrefixInput(e) {
    const currentValue = e.target.value.trim();
    const shouldEnable = currentValue && currentValue !== this.lastSavedPrefix;
    if (this.saveButton) {
      this.saveButton.disabled = !shouldEnable;
      
      if (shouldEnable) {
        this.saveButton.style.background = '#4285f4';
        this.saveButton.style.cursor = 'pointer';
      } else {
        this.saveButton.style.background = '#cccccc';
        this.saveButton.style.cursor = 'not-allowed';
      }
    }
  }

  async handlePrefixSave() {
    const prefix = this.searchPrefix.value.trim();
    if (!prefix) return;
    
    if (this.saveButton) {
      this.saveButton.disabled = true;
      this.saveButton.style.background = '#cccccc';
      this.saveButton.style.cursor = 'not-allowed';
    }
    
    try {
      console.log('저장하려는 접두어:', prefix);
      await chrome.storage.local.set({ searchPrefix: prefix });
      console.log('스토리지에 접두어 저장 완료');
      await chrome.runtime.sendMessage({
        action: 'updateSearchPrefix',
        prefix: prefix
      });
      console.log('백그라운드에 접두어 업데이트 메시지 전송 완료');
      
      this.lastSavedPrefix = prefix;
      setTimeout(() => window.close(), this.POPUP_CLOSE_DELAY);
    } catch (error) {
      console.error('접두어 저장 오류:', error);
      if (this.saveButton) {
        this.saveButton.disabled = false;
        this.saveButton.style.background = '#4285f4';
        this.saveButton.style.cursor = 'pointer';
      }
    }
  }

  async handleToggleChange(e) {
    try {
      const newState = e.target.checked;
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      await chrome.runtime.sendMessage({ action: 'toggleUnblock', state: newState, tabId: tab.id });
      setTimeout(() => window.close(), 300);
    } catch (error) {
      console.error('상태 변경 요청 오류:', error);
      e.target.checked = !e.target.checked;
    }
  }
  
  handleSkipTimeInput(e) {
    const value = parseInt(e.target.value);
    const isValid = value && value >= 1 && value <= 60;
    const isDifferent = value !== this.lastSavedSkipTime;
    
    if (this.skipTimeSaveButton) {
      this.skipTimeSaveButton.disabled = !isValid || !isDifferent;
      
      if (!this.skipTimeSaveButton.disabled) {
        this.skipTimeSaveButton.style.background = '#4285f4';
        this.skipTimeSaveButton.style.cursor = 'pointer';
      } else {
        this.skipTimeSaveButton.style.background = '#cccccc';
        this.skipTimeSaveButton.style.cursor = 'not-allowed';
      }
    }
  }
  
  async handleSkipTimeSave() {
    const skipTime = parseInt(this.skipTimeInput.value);
    if (!skipTime || skipTime < 1 || skipTime > 60) return;
    
    if (this.skipTimeSaveButton) {
      this.skipTimeSaveButton.disabled = true;
      this.skipTimeSaveButton.style.background = '#cccccc';
      this.skipTimeSaveButton.style.cursor = 'not-allowed';
    }
    
    try {
      await chrome.runtime.sendMessage({
        action: 'updateSkipTime',
        skipTime: skipTime
      });
      this.lastSavedSkipTime = skipTime;
      setTimeout(() => window.close(), this.POPUP_CLOSE_DELAY);
    } catch (error) {
      console.error('스킵 시간 저장 오류:', error);
      if (this.skipTimeSaveButton) {
        this.skipTimeSaveButton.disabled = false;
        this.skipTimeSaveButton.style.background = '#4285f4';
        this.skipTimeSaveButton.style.cursor = 'pointer';
      }
    }
  }

  handleTwitterSkipTimeInput(e) {
    const value = parseInt(e.target.value);
    const isValid = value && value >= 1 && value <= 60;
    const isDifferent = value !== this.lastSavedTwitterSkipTime;
    
    if (this.twitterSkipTimeSaveButton) {
      this.twitterSkipTimeSaveButton.disabled = !isValid || !isDifferent;
      
      if (!this.twitterSkipTimeSaveButton.disabled) {
        this.twitterSkipTimeSaveButton.style.background = '#4285f4';
        this.twitterSkipTimeSaveButton.style.cursor = 'pointer';
      } else {
        this.twitterSkipTimeSaveButton.style.background = '#cccccc';
        this.twitterSkipTimeSaveButton.style.cursor = 'not-allowed';
      }
    }
  }
  
  async handleTwitterSkipTimeSave() {
    const skipTime = parseInt(this.twitterSkipTimeInput.value);
    if (!skipTime || skipTime < 1 || skipTime > 60) return;
    
    if (this.twitterSkipTimeSaveButton) {
      this.twitterSkipTimeSaveButton.disabled = true;
      this.twitterSkipTimeSaveButton.style.background = '#cccccc';
      this.twitterSkipTimeSaveButton.style.cursor = 'not-allowed';
    }
    
    try {
      await chrome.storage.local.set({ twitterSkipTime: skipTime });
      await chrome.runtime.sendMessage({
        action: 'updateTwitterSkipTime',
        skipTime: skipTime
      }).catch(() => {});
      this.lastSavedTwitterSkipTime = skipTime;
      setTimeout(() => window.close(), this.POPUP_CLOSE_DELAY);
    } catch (error) {
      console.error('트위터 스킵 시간 저장 오류:', error);
      if (this.twitterSkipTimeSaveButton) {
        this.twitterSkipTimeSaveButton.disabled = false;
        this.twitterSkipTimeSaveButton.style.background = '#4285f4';
        this.twitterSkipTimeSaveButton.style.cursor = 'pointer';
      }
    }
  }

  async handleDCRedirectToggle(e) {
    try {
      const isEnabled = e.target.checked;
      await chrome.storage.local.set({ dcRedirectEnabled: isEnabled });
      this.isDCRedirectEnabled = isEnabled;
      
      // 현재 활성화된 탭에 변경된 상태를 알림
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab && tab.url && tab.url.includes('dcinside.com')) {
        chrome.tabs.sendMessage(tab.id, {
          action: 'toggleDCRedirect',
          enabled: isEnabled
        }).catch(err => {
          console.log('디시인사이드 리다이렉트 토글 메시지 전송 실패:', err);
        });
      }
      
      setTimeout(() => window.close(), 300);
    } catch (error) {
      console.error('디시인사이드 리다이렉트 상태 변경 오류:', error);
      e.target.checked = !e.target.checked;
    }
  }

  decodeBase64(input) {
    if (!input || typeof input !== 'string') return null;
    let clean = input.trim();
    // Remove data URL prefix if present e.g. data:text/plain;base64,
    clean = clean.replace(/^data:[^;]+;base64,/, '');
    // URL decode if percent-encoded
    try {
      if (clean.includes('%')) {
        clean = decodeURIComponent(clean);
      }
    } catch (e) {}
    // Remove whitespace and newlines
    clean = clean.replace(/\s+/g, '');
    // Support URL-safe Base64 (- and _ instead of + and /)
    clean = clean.replace(/-/g, '+').replace(/_/g, '/');
    // Fix missing padding
    while (clean.length % 4 !== 0) {
      clean += '=';
    }
    // Validate characters
    if (!/^[A-Za-z0-9+/=]+$/.test(clean)) {
      return null;
    }
    try {
      const binaryStr = atob(clean);
      const bytes = new Uint8Array(binaryStr.length);
      for (let i = 0; i < binaryStr.length; i++) {
        bytes[i] = binaryStr.charCodeAt(i);
      }
      return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    } catch (e) {
      return null;
    }
  }

  async handleBase64Decode() {
    if (!this.base64Input) return;
    const rawVal = this.base64Input.value.trim();
    if (!rawVal) return;

    const decoded = this.decodeBase64(rawVal);
    if (!decoded) {
      if (this.base64ResultArea) this.base64ResultArea.style.display = 'flex';
      if (this.base64Output) {
        this.base64Output.value = '';
        this.base64Output.placeholder = getMessage('base64Invalid');
      }
      if (this.base64Status) {
        this.base64Status.textContent = getMessage('base64Invalid');
        this.base64Status.style.color = '#d93025';
      }
      if (this.base64OpenBtn) this.base64OpenBtn.style.display = 'none';
      return;
    }

    if (this.base64ResultArea) this.base64ResultArea.style.display = 'flex';
    if (this.base64Output) {
      this.base64Output.value = decoded;
    }

    // Auto copy to clipboard
    try {
      await navigator.clipboard.writeText(decoded);
      if (this.base64Status) {
        this.base64Status.textContent = getMessage('base64Copied');
        this.base64Status.style.color = '#1e8e3e';
      }
    } catch (e) {
      if (this.base64Status) {
        this.base64Status.textContent = '';
      }
    }

    // Check if decoded text is a URL or magnet link
    const isUrl = /^https?:\/\//i.test(decoded) || /^magnet:\?/i.test(decoded);
    if (this.base64OpenBtn) {
      this.base64OpenBtn.style.display = isUrl ? 'inline-block' : 'none';
    }
  }

  async handleBase64Copy() {
    if (!this.base64Output || !this.base64Output.value) return;
    try {
      await navigator.clipboard.writeText(this.base64Output.value);
      if (this.base64Status) {
        this.base64Status.textContent = getMessage('base64Copied');
        this.base64Status.style.color = '#1e8e3e';
      }
    } catch (e) {
      console.error('클립보드 복사 실패:', e);
    }
  }

  handleBase64Open() {
    if (!this.base64Output) return;
    const text = this.base64Output.value.trim();
    if (!text) return;
    if (/^https?:\/\//i.test(text) || /^magnet:\?/i.test(text)) {
      chrome.tabs.create({ url: text });
    }
  }
  
}

// 클래스 초기화
new PopupManager();
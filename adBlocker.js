// adBlocker.js: 광고 및 악성 팝업, 투명 오버레이를 감지하고 차단하는 스크립트
(function() {
  if (window.__AdBlockerInitialized) return;
  window.__AdBlockerInitialized = true;
  
  const hostname = window.location.hostname.toLowerCase().replace(/^www\./, '');
  const isHitomiSite = hostname.includes('hitomi.la');
  const isTwidougaSite = hostname.includes('twidouga.net');
  const isSwiftUploadsSite = hostname.includes('swiftuploads.com');
  const isGameRepackSite = hostname.includes('game-repack.site');
  const isMegaupSite = hostname.includes('megaup.net');
  let isMrJavSite = false;
  try {
    isMrJavSite = hostname.includes('mrjav.net') || (window.top && window.top.location.hostname.includes('mrjav.net'));
  } catch(e) {}
  let isJavHDPornSite = false;
  try {
    isJavHDPornSite = hostname.includes('javhdporn.') || (window.top && window.top.location.hostname.includes('javhdporn.'));
  } catch(e) {}
  
  const blockedDomains = [
    'stripchatgirls', 'stripchat', 'chaturbate', 'livejasmin', 'biotrck',
    'sivycafybemude', 'pemsrv', 'magsrv', '378ed00341',
    'trafficjunky', 'adskeeper', 'ad-maven', 'admaven', 'kilojaya', 'satisfiednews',
    'gullible-thanks', 'tsyndicate', 'alfalfaemployeeresource', 'few-politics',
    'waqool', 'rmhfrtnd', 'wpadmngr', 'mqy60aa7.shop', 'popads', 'popcash',
    'propellerads', 'adsterra', 'exoclick', 'hilltopads', 'monetag', 'clickadu',
    'yadro', 'adclick', 'doubleclick', 'onclick', 'vidoomy', 'clickaine',
    'richpush', 'clickguard', 'zeroredirect', 'adrevenue', 'adsupply',
    'adcolony', 'taboola', 'outbrain', 'bet365', '1xbet',
    '0lluihle', 'realsrv', 'bkcdn', 'pncloudfl', 'labadena', 'tapioni', 'affectionatestorage', 'runative-syndicate',
    'adspyglass', 'sh-cdn', 'antiadxxxspy', '0i0i0i0', 'werefilledwit', 'deofleadyetca', 'unlockr',
    'content-sync', 'alaphoid', 'udzpel', 'whitetrafsa', 'jads.co', 'javhd-trk'
  ];

  const allowedDownloadHosts = [
    'mega.nz', 'mega.co.nz', 'drive.google.com', 'mediafire.com', '1fichier.com',
    'qiwi.gg', 'gofile.io', 'pixeldrain.com', 'krakenfiles.com', 'datanodes.to',
    'onedrive.live.com', 'sharemods.com', 'letsupload.io', 'send.cm',
    'buzzheavier.com', 'multiup.org', 'bowfile.com', 'uploadhub.to',
    'file-me.top', 'swiftuploads.com', 'up-4ever.net', 'zovo.ink', 'zovo2.top',
    'rapidgator.net', 'turbobit.net', 'nitroflare.com', 'ddownload.com',
    'workupload.com', 'fitgirl-repacks.site', 'dodi-repacks.site', 'steamrip.com',
    'rutracker.org', 'katfile.com', 'rosefile.net', 'dropgalaxy.com',
    'modsfire.com', 'anonfiles.com', 'bayfiles.com', 'uploadhaven.com',
    'fuckingfast.co', 'clicknupload.click', 'clicknupload.net', 'hexupload.net',
    'userscloud.com', 'filestore.me', 'vshare.eu', 'streamtape.com',
    'megaup.net', 'download.megaup.net'
  ];

  // 정상 서비스 사이트 목록 (React/Next.js 기반 모달 및 딤 레이어를 보호)
  const isSafeSite = [
    'coupang.com', 'naver.com', 'daum.net', 'google.', 'youtube.com',
    'github.com', 'toss.im', 'kakao.com', 'netflix.com', 'instagram.com',
    'twitter.com', 'x.com', 'facebook.com', 'amazon.', 'ai-open.kr'
  ].some(safe => hostname.includes(safe));

  // 1. 화면 전체를 덮는 투명 오버레이(클릭 가로채기 팝업 유도 레이어) 감지 및 무력화
  function removeTransparentOverlays() {
    // 정상적인 쇼핑몰/포털 사이트에서는 React 가상 DOM 충돌 방지를 위해 범용 오버레이 스캔 제외
    if (isSafeSite) return;

    try {
      const candidates = document.querySelectorAll('div, a, section, span, iframe');
      const winW = window.innerWidth || document.documentElement.clientWidth;
      const winH = window.innerHeight || document.documentElement.clientHeight;
      if (!winW || !winH) return;

      candidates.forEach(el => {
        if (el.dataset.overlayChecked === 'true') return;

        // 정상적인 모달, 드롭다운, 백드롭 UI 요소, 게임/에뮬레이터 디스플레이 및 그리드 아이템 제외
        const className = (el.className || '').toString().toLowerCase();
        const idName = (el.id || '').toString().toLowerCase();
        const isNormalUI = [
          'modal', 'backdrop', 'dim', 'dialog', 'layer', 'portal', 'tooltip', 'dropdown',
          'search', 'menu', 'grid-item', 'thumb', 'card', 'display', 'game', 'player',
          'canvas', 'screen', 'viewer', 'stage', 'emulator', 'video', 'tray', 'container',
          'navbar', 'header', 'footer'
        ].some(keyword => className.includes(keyword) || idName.includes(keyword));
        if (isNormalUI) return;

        // 캔버스, 비디오, 오디오 등 정상 미디어 요소를 포함하는 경우 절대 오버레이로 판단하지 않음
        if (el.querySelector && el.querySelector('canvas, video, audio, embed, object, svg, img')) {
          return;
        }

        const style = window.getComputedStyle(el);
        const pos = style.getPropertyValue('position');
        if (pos !== 'fixed' && pos !== 'absolute') return;

        const zIndex = parseInt(style.getPropertyValue('z-index'), 10) || 0;
        const opacity = parseFloat(style.getPropertyValue('opacity')) || 1;
        const rect = el.getBoundingClientRect();

        // 화면의 60% 이상을 덮는 오버레이
        const isCovering = rect.width >= winW * 0.6 && rect.height >= winH * 0.6;
        if (!isCovering) return;

        // 배경색 투명도 검사 (solid 불투명 배경은 클릭 가로채기 투명 오버레이가 아님)
        const bgColor = style.getPropertyValue('background-color') || '';
        let isTransparentBg = false;
        if (!bgColor || bgColor === 'transparent') {
          isTransparentBg = true;
        } else {
          const m = bgColor.match(/rgba\s*\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*([\d.]+)\s*\)/i);
          if (m && parseFloat(m[1]) < 0.15) {
            isTransparentBg = true;
          }
        }

        // 실제로 투명하거나 반투명한 요소인지 확인 (불투명한 검은색/흰색 화면은 게임/모달이므로 제외)
        const isTransparent = opacity < 0.15 || (isTransparentBg && opacity <= 1);
        if (!isTransparent) return;

        // zIndex가 높고(>= 100) 텍스트나 입력 폼/버튼이 없는 투명 클릭 가로채기 레이어
        const hasText = (el.innerText || '').trim().length > 30;
        const hasInputs = el.querySelector('input, textarea, select, button');
        if (!hasText && !hasInputs && zIndex >= 100) {
          console.log('[AdBlocker] 투명 오버레이 무력화 (React 안전 모드):', el);
          el.dataset.overlayChecked = 'true';
          // React의 removeChild 충돌 방지를 위해 el.remove() 대신 스타일만 무력화
          el.style.setProperty('display', 'none', 'important');
          el.style.setProperty('pointer-events', 'none', 'important');
          el.style.setProperty('visibility', 'hidden', 'important');
          el.style.setProperty('opacity', '0', 'important');
        }
      });
    } catch (error) {}
  }

  // 2. 가짜 다운로드 버튼 및 공통 악성 광고 차단 CSS 주입
  function addBlockingStyles() {
    // 정상적인 쇼핑몰/포털/검색엔진 사이트에서는 스타일 오염 방지
    if (isSafeSite) return;

    const styleEl = document.createElement('style');
    styleEl.id = 'tm-ad-blocker-style';
    
    let css = `
      #ad-gate,
      .ad-gate-overlay,
      #custom-interstitial,
      .interstitial-overlay,
      .file-download-btnn,
      .random,
      .ts-im-ad-link,
      [class*="ts-im-"],
      .exo-ipp-image,
      .msg-ipp-image,
      [class*="exo-ipp"],
      [class*="msg-ipp"],
      .msg-native-widget,
      .exo-native-widget,
      .msg-native-widget-outer-container,
      .exo-native-widget-outer-container,
      .msg-native-widget-item-container,
      .exo-native-widget-item-container,
      .msg-native-widget-item,
      .exo-native-widget-item,
      .msg-native-widget-item-image,
      .exo-native-widget-item-image,
      [class*="native-widget"],
      [class*="exo-native"],
      [class*="msg-native"],
      [style*="bkcdn.net"],
      [style*="pncloudfl.com"],
      .adsbyexoclick,
      [data-idzone],
      [data-zoneid],
      [data-asg-ins],
      [data-asg],
      [data-tag="asg"],
      [class*="asgvideo"],
      [class*="asgvjs"],
      .asg-ad-container,
      .asg-container,
      .asg-tag,
      .asgvjs-ad-playing,
      .asg-ad-label,
      .asg-badge,
      a[href*="adspyglass"],
      iframe[src*="adspyglass"],
      iframe[src*="sh-cdn"],
      img[src*="pncloudfl.com"],
      img[src*="bkcdn.net"],
      iframe[src*="0lluihle"],
      iframe[src*="realsrv"],
      iframe.na,
      .adblock-wall,
      iframe[src*="waqool"],
      iframe[src*="rmhfrtnd"],
      iframe[src*="few-politics"] {
        display: none !important;
        visibility: hidden !important;
        opacity: 0 !important;
        pointer-events: none !important;
        height: 0 !important;
        max-height: 0 !important;
        overflow: hidden !important;
        z-index: -9999 !important;
      }
    `;

    // twidouga.net 전용 스타일 (그리드 카드 클릭 보장 및 상위 광고 차단)
    if (isTwidougaSite) {
      css += `
        .grid-item {
          pointer-events: auto !important;
          z-index: 10 !important;
        }
        .grid-item a.grid-item-link,
        .grid-item a.grid-item-link * {
          pointer-events: auto !important;
          cursor: pointer !important;
        }
        .grid-item img.thumb {
          pointer-events: auto !important;
          cursor: pointer !important;
        }
      `;
    }

    // hitomi.la 전용 스타일 (일반 사이트의 .content, .image 등을 오염시키지 않도록 분리)
    if (isHitomiSite) {
      css += `
        #cover, #display, .gallery, .content, #image-container, #content-container,
        .cover, .image, .image-container, .thumbnail-container,
        img[src*="hitomi"], img[src*="image"], img[data-src] {
          display: block !important;
          visibility: visible !important;
          opacity: 1 !important;
          pointer-events: auto !important;
        }
      `;
    }

    // megaup.net 전용 스타일 (배너 광고 및 팝업 오버레이 숨김)
    if (isMegaupSite) {
      css += `
        .advert-wrapper,
        .bottom-advert,
        .advert-page-footer,
        div[class*="advert"],
        iframe[src*="werefilledwit"],
        iframe[src*="deofleadyetca"],
        iframe[src*="unlockr"],
        .pum-overlay {
          display: none !important;
          visibility: hidden !important;
          opacity: 0 !important;
          height: 0 !important;
          pointer-events: none !important;
        }
      `;
    }

    // javhdporn.net 전용 스타일 (배너 광고, 팝업/팝언더 위젯 및 트래킹 버튼 숨김)
    if (isJavHDPornSite) {
      css += `
        #tracking-url,
        .tracking-button-url,
        .under-player-ad-mobile,
        .header-ad-desktop,
        .header-ad-mobile,
        #next-to-video-1,
        #next-to-video-2,
        #next-to-video-3,
        [data-tag="asg"],
        [data-spots],
        iframe[src*="whitetrafsa"],
        iframe[src*="pornfhd.com/files/banner"],
        iframe[src*="jads.co"],
        div[class*="native-widget"] {
          display: none !important;
          visibility: hidden !important;
          opacity: 0 !important;
          height: 0 !important;
          pointer-events: none !important;
        }
      `;
    }

    styleEl.textContent = css;
    if (document.head) document.head.appendChild(styleEl);
    else if (document.documentElement) document.documentElement.appendChild(styleEl);
    else document.addEventListener('DOMContentLoaded', () => { if (document.head) document.head.appendChild(styleEl); });
  }

  // 3. 캡처 단계에서 광고 링크 직접 클릭 방지 및 정상 링크 클릭 시 팝언더 전파 방어
  function setupClickProtection() {
    window.addEventListener('click', function(e) {
      const link = e.target.closest ? e.target.closest('a') : null;
      if (!link) return;

      const href = (link.href || '').toLowerCase();
      const isInternal = href.includes(hostname) || href.startsWith('/') || href.startsWith('#') || href.startsWith('javascript:');
      const isDownloadHost = allowedDownloadHosts.some(domain => href.includes(domain)) || href.startsWith('magnet:');

      // A. 내부 링크나 정상 다운로드 링크(진짜 주소)는 무조건 안전하게 허용
      if (isInternal || isDownloadHost) {
        link.dataset.trustedUserClick = 'true';
        return;
      }

      // A-1. javhdporn 사이트에서 외부 광고/트래킹 링크 클릭 원천 차단
      if (isJavHDPornSite) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        console.warn('[AdBlocker] javhdporn 외부 광고 링크 클릭 차단:', link.href);
        return;
      }

      // B. 외부 링크 중 명백한 광고 도메인 링크 클릭 차단
      const isAd = blockedDomains.some(domain => href.includes(domain));
      if (isAd) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        console.warn('[AdBlocker] 악성 광고 링크 클릭 차단:', link.href);
        return;
      }
    }, true);
  }

  // 4. 리디렉션 및 특정 사이트 전용 로직
  function preventRedirects() {
    let lastLocation = window.location.href;
    
    if (isMrJavSite) {
      try {
        const pageId = btoa(window.location.pathname).substring(0, 16);
        sessionStorage.setItem('v_pop_' + pageId, '3');
      } catch (e) {}
    }

    if (isGameRepackSite) {
      const forceNavigate = function(e) {
        const link = e.target.closest('a');
        if (link) {
          const href = link.href || '';
          const isInternal = href.includes(hostname) || href.startsWith('/') || href.startsWith('#') || href === '';
          const isAllowed = allowedDownloadHosts.some(domain => href.toLowerCase().includes(domain)) || href.startsWith('magnet:');
          
          if (isInternal || isAllowed) {
            e.stopPropagation();
            if (e.type === 'click') {
              e.preventDefault();
              link.removeAttribute('target');
              console.log('[GameRepack] 안전 강제 이동:', href);
              if (href && href !== 'javascript:void(0)' && href !== '#') {
                window.location.href = href;
              }
            }
          }
        }
      };

      window.addEventListener('click', forceNavigate, true);
      window.addEventListener('mousedown', forceNavigate, true);
      window.addEventListener('mouseup', forceNavigate, true);
      window.addEventListener('pointerdown', forceNavigate, true);
      window.addEventListener('pointerup', forceNavigate, true);

      setInterval(() => {
        try {
          document.querySelectorAll('.file-download-btnn, .random').forEach(el => {
            el.style.display = 'none';
          });
        } catch(e) {}
      }, 1000);
    }

    if (isTwidougaSite || isSwiftUploadsSite) {
      window.addEventListener('submit', function(e) {
        if (isSwiftUploadsSite && e.target && e.target.tagName === 'FORM') {
          const t = e.target.target ? e.target.target.toLowerCase() : '';
          if (t && !['_self', '_top', '_parent'].includes(t)) {
            e.preventDefault();
            console.log('[SwiftUploads] 폼 제출 팝언더 차단:', e.target.action);
            e.target.removeAttribute('target');
            if (!e.target.action.toLowerCase().includes(hostname)) e.preventDefault();
          }
        }
      }, true);

      window.addEventListener('click', function(e) {
        if (isSwiftUploadsSite) {
          const link = e.target.closest('a');
          if (link) {
            const href = link.href || '';
            const t = link.target ? link.target.toLowerCase() : '';
            const hasNewTabTarget = t && !['_self', '_top', '_parent'].includes(t);
            const isExternalHref = href && !href.toLowerCase().includes(hostname) && !href.startsWith('/') && !href.startsWith('javascript:');

            if (hasNewTabTarget || isExternalHref) {
              e.preventDefault();
              e.stopPropagation();
              console.log('[SwiftUploads] 외부/팝업 링크 클릭 차단:', href, t);
              link.removeAttribute('target');
              if (isExternalHref) {
                link.href = 'javascript:void(0)';
              } else {
                if (href && href !== 'javascript:void(0)') window.location.href = href;
              }
            }
          }
        }
      }, true);

      if (isTwidougaSite) {
        window.addEventListener('click', function(e) {
          setTimeout(() => {
            if (window.location.href !== lastLocation) {
              const newUrl = window.location.href;
              const isBlocked = blockedDomains.some(domain => newUrl.toLowerCase().includes(domain));
              if (isBlocked) {
                console.log('[Twidouga] 클릭 후 차단된 리디렉션 시도:', newUrl);
                history.pushState(null, '', lastLocation);
              } else {
                lastLocation = newUrl;
              }
            }
          }, 50);
        }, true);
        
        document.addEventListener('click', function(e) {
          if (e.target.tagName === 'A' || e.target.closest('a') || e.target.classList.contains('thumb') || e.target.classList.contains('thumbnail')) {
            setTimeout(() => {
              const currentUrl = window.location.href;
              const isAdUrl = blockedDomains.some(domain => currentUrl.toLowerCase().includes(domain));
              if (isAdUrl || currentUrl !== lastLocation) {
                console.log('[Twidouga] 동영상 클릭 후 리디렉션 차단:', currentUrl);
                history.pushState(null, '', lastLocation);
              }
            }, 100);
          }
        }, true);

        const originalPushState = history.pushState;
        const originalReplaceState = history.replaceState;
        history.pushState = function(state, title, url) {
          if (url && blockedDomains.some(domain => url.toLowerCase().includes(domain))) {
            console.log('[Twidouga] pushState 리디렉션 차단:', url);
            return;
          }
          return originalPushState.apply(this, arguments);
        };
        history.replaceState = function(state, title, url) {
          if (url && blockedDomains.some(domain => url.toLowerCase().includes(domain))) {
            console.log('[Twidouga] replaceState 리디렉션 차단:', url);
            return;
          }
          return originalReplaceState.apply(this, arguments);
        };
      }
    }

    if (isSwiftUploadsSite) {
      setInterval(() => {
        try {
          const buttons = document.querySelectorAll('button');
          let fakeBtn = null;
          let realBtn = null;
          
          buttons.forEach(btn => {
            const text = btn.textContent.trim();
            if (text.includes('Get Download Link')) fakeBtn = btn;
            if (text.includes('Free Download')) realBtn = btn;
          });
          
          if (fakeBtn && realBtn) {
            const realStyle = window.getComputedStyle(realBtn);
            if (realStyle.display === 'none' || realStyle.visibility === 'hidden' || realBtn.offsetHeight === 0) {
              fakeBtn.style.setProperty('display', 'none', 'important');
              if (fakeBtn.parentElement) fakeBtn.parentElement.style.setProperty('display', 'none', 'important');
              
              realBtn.style.setProperty('display', 'block', 'important');
              realBtn.style.setProperty('visibility', 'visible', 'important');
              realBtn.style.setProperty('opacity', '1', 'important');
              realBtn.removeAttribute('disabled');
              
              if (realBtn.dataset.adShield !== 'true') {
                realBtn.dataset.adShield = 'true';
                realBtn.addEventListener('click', function(e) {
                  e.stopPropagation();
                  console.log('[SwiftUploads] 진짜 다운로드 버튼 클릭');
                });
              }
              
              let parent = realBtn.parentElement;
              while (parent && parent.tagName !== 'BODY') {
                if (window.getComputedStyle(parent).display === 'none' || parent.style.display === 'none') {
                  parent.style.setProperty('display', 'block', 'important');
                }
                parent = parent.parentElement;
              }
            }
          }
        } catch(e) {}
      }, 500);
    }

    if (isMegaupSite) {
      // 1. 진짜 다운로드 링크 클릭 시 광고 가로채기 방지 및 네비게이션 보장
      window.addEventListener('click', function(e) {
        const link = e.target.closest ? e.target.closest('a') : null;
        if (!link) return;
        const href = (link.href || '').trim();
        const isMegaupDownload = href.includes('download.megaup.net') || (href.includes('megaup.net') && href.includes('?url='));
        if (isMegaupDownload) {
          link.removeAttribute('target');
          e.stopPropagation();
          console.log('[Megaup] 다운로드 링크 클릭 보호:', href);
          return;
        }

        // 외부 광고 링크 클릭 시 차단
        const isInternal = href.includes(hostname) || href.startsWith('/') || href.startsWith('#') || href.startsWith('javascript:');
        const isAllowed = allowedDownloadHosts.some(domain => href.toLowerCase().includes(domain));
        if (!isInternal && !isAllowed) {
          e.preventDefault();
          e.stopPropagation();
          console.warn('[Megaup] 외부 광고 링크 클릭 차단:', href);
        }
      }, true);

      // 2. 카운트다운 스킵 및 다운로드 링크 즉시 노출
      const revealMegaupDownload = function() {
        try {
          const timerEl = document.querySelector('.download-timer');
          const btnFreeEl = document.querySelector('.btn-free-element');
          if (!timerEl) return;

          const existingLink = timerEl.querySelector('a[href*="download.megaup.net"]');
          if (existingLink) {
            timerEl.style.setProperty('display', 'block', 'important');
            if (btnFreeEl) btnFreeEl.style.setProperty('display', 'none', 'important');
            existingLink.removeAttribute('target');
            return;
          }

          const scripts = document.querySelectorAll('script:not([src])');
          for (let s of scripts) {
            const m = s.textContent.match(/https:\/\/download\.megaup\.net\/\?url=[a-zA-Z0-9+/=]+/);
            if (m && m[0]) {
              const downloadUrl = m[0];
              timerEl.innerHTML = `<a class="btn btn--primary" href="${downloadUrl}"><span class="btn__text">DOWNLOAD / VIEW NOW</span></a>`;
              timerEl.style.setProperty('display', 'block', 'important');
              if (btnFreeEl) btnFreeEl.style.setProperty('display', 'none', 'important');
              const newLink = timerEl.querySelector('a');
              if (newLink) newLink.removeAttribute('target');
              console.log('[Megaup] 다운로드 링크 즉시 노출 성공:', downloadUrl);
              break;
            }
          }
        } catch(e) {}
      };

      revealMegaupDownload();
      const megaupTimer = setInterval(revealMegaupDownload, 200);
      setTimeout(() => clearInterval(megaupTimer), 5000);
    }
  }
  
  // 1.1 특정 악성 광고 위젯(Native Widget, In-Page Push, 푸시 알림 광고, 0lluihle 아이프레임 등) 능동적 제거
  function removeAdWidgets() {
    if (isSafeSite) return;
    try {
      const adElements = document.querySelectorAll(
        '.ts-im-ad-link, [class*="ts-im-"], .exo-ipp-image, .msg-ipp-image, [class*="exo-ipp"], [class*="msg-ipp"], ' +
        '.msg-native-widget, .exo-native-widget, [class*="native-widget"], [class*="exo-native"], [class*="msg-native"], ' +
        'img[src*="pncloudfl.com"], img[src*="bkcdn.net"], [style*="bkcdn.net"], [style*="pncloudfl.com"], ' +
        'iframe[src*="0lluihle"], iframe[src*="realsrv"], iframe.na, .adsbyexoclick, [data-idzone], [data-zoneid], .adblock-wall, ' +
        '[data-asg-ins], [data-asg], [data-tag="asg"], [class*="asgvideo"], [class*="asgvjs"], .asg-ad-container, a[href*="adspyglass"], iframe[src*="adspyglass"], iframe[src*="sh-cdn"]'
      );
      adElements.forEach(el => {
        // 네이티브 위젯 및 이미지 요소 직접 은닉
        el.style.setProperty('display', 'none', 'important');
        el.style.setProperty('pointer-events', 'none', 'important');
        el.style.setProperty('visibility', 'hidden', 'important');
        el.style.setProperty('height', '0px', 'important');

        let parent = el.parentElement;
        let depth = 0;
        while (parent && parent !== document.body && parent !== document.documentElement && depth < 4) {
          // 중요 컨테이너, 레이아웃, 플레이어, 정상 콘텐츠 래퍼는 절대 부모 은닉하지 않음
          if (
            parent.id === 'sextb-player' || 
            parent.id === 'video-player' || 
            parent.id === 'video-player-area' || 
            parent.classList.contains('video-player') || 
            parent.classList.contains('responsive-player') || 
            parent.id === 'app' || 
            parent.id === 'root' || 
            parent.id === 'content' || 
            parent.id === 'main' ||
            parent.classList.contains('container') || 
            parent.classList.contains('tray') || 
            parent.classList.contains('player-wrapper') || 
            parent.classList.contains('player_div') ||
            parent.tagName === 'MAIN' || 
            parent.tagName === 'ARTICLE' || 
            parent.tagName === 'SECTION' || 
            parent.tagName === 'NAV' || 
            parent.tagName === 'HEADER' || 
            parent.tagName === 'FOOTER' ||
            (parent.querySelector && parent.querySelector('.container, .tray, .movie-card, .grid-item, video, iframe, h1, h2, h3, h4, h5, article, section, nav')) ||
            (parent.innerText || '').length > 80
          ) {
            break;
          }

          const pStyle = window.getComputedStyle(parent);
          const pPos = pStyle.getPropertyValue('position');
          const pText = (parent.innerText || '').toLowerCase();
          const isExplicitAdWrapper = parent.classList.contains('ts-im-ad-link') || 
                                     parent.classList.contains('msg-native-widget') ||
                                     parent.classList.contains('exo-native-widget') ||
                                     parent.classList.contains('msg-native-widget-outer-container') ||
                                     parent.classList.contains('exo-native-widget-outer-container') ||
                                     parent.classList.contains('asg-ad-container') ||
                                     parent.classList.contains('asg-container') ||
                                     parent.hasAttribute('data-idzone') ||
                                     parent.hasAttribute('data-zoneid') ||
                                     parent.hasAttribute('data-asg-ins') ||
                                     parent.hasAttribute('data-asg');

          const isFloatingAd = (pPos === 'fixed' || pPos === 'absolute') && 
                               (pText.includes('are you 18+') || pText.includes('fake porn') || pText.includes('adspyglass'));

          if (isExplicitAdWrapper || isFloatingAd) {
            parent.style.setProperty('display', 'none', 'important');
            parent.style.setProperty('pointer-events', 'none', 'important');
            parent.style.setProperty('visibility', 'hidden', 'important');
            parent.style.setProperty('height', '0px', 'important');
            break;
          }
          depth++;
          parent = parent.parentElement;
        }
      });
    } catch(e) {}
  }

  function init() {
    addBlockingStyles();
    removeTransparentOverlays();
    removeAdWidgets();
    setupClickProtection();
    preventRedirects();

    // DOM 변화 감시로 동적 투명 오버레이 및 광고 위젯 실시간 제거
    const overlayObserver = new MutationObserver(() => {
      removeTransparentOverlays();
      removeAdWidgets();
    });

    if (document.documentElement) {
      overlayObserver.observe(document.documentElement, { childList: true, subtree: true });
    }

    setInterval(removeTransparentOverlays, 1000);
    setInterval(removeAdWidgets, 800);
  }
  
  init();
})();

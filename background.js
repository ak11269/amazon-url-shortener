import {
  AMAZON_URL_PATTERNS,
  buildShortAmazonUrl,
  extractAsinFromDocument,
  isAmazonUrl,
  shortenAmazonUrl
} from "./url-shortener.js";

const MENU_COPY_PAGE_ID = "copy-amazon-page-short-url";
const MENU_COPY_LINK_ID = "copy-amazon-link-short-url";

function registerContextMenus() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_COPY_PAGE_ID,
      title: "このページのAmazon短縮URLをコピー",
      contexts: ["page", "selection", "image", "video", "audio", "frame", "link"],
      documentUrlPatterns: AMAZON_URL_PATTERNS
    });

    chrome.contextMenus.create({
      id: MENU_COPY_LINK_ID,
      title: "リンク先のAmazon短縮URLをコピー",
      contexts: ["link"],
      targetUrlPatterns: AMAZON_URL_PATTERNS
    });
  });
}

chrome.runtime.onInstalled.addListener(() => {
  registerContextMenus();
});

/**
 * Resolves the shortened Amazon URL for a tab, falling back to DOM inspection if needed.
 * @param {number} tabId
 * @param {string} rawUrl
 * @param {boolean} allowDomFallback
 * @returns {Promise<{ shortUrl: string, asin: string } | null>}
 */
async function resolveShortUrl(tabId, rawUrl, allowDomFallback) {
  const directResult = shortenAmazonUrl(rawUrl);
  if (directResult) {
    return directResult;
  }

  if (!allowDomFallback || !isAmazonUrl(rawUrl) || typeof tabId !== "number") {
    return null;
  }

  try {
    const [{ result: asin } = {}] = await chrome.scripting.executeScript({
      target: { tabId },
      func: extractAsinFromDocument
    });

    if (asin) {
      const hostname = new URL(rawUrl).hostname;
      return {
        shortUrl: buildShortAmazonUrl(hostname, asin),
        asin
      };
    }
  } catch {
    // Ignore script injection errors on restricted pages
  }

  return null;
}

/**
 * Self-contained function executed inside the active tab to copy text and show a toast.
 * @param {string | null} textToCopy
 * @param {string} titleMessage
 * @param {string} detailMessage
 * @param {boolean} isError
 */
async function copyAndNotifyInPage(textToCopy, titleMessage, detailMessage, isError) {
  let copied = false;

  if (textToCopy) {
    try {
      await navigator.clipboard.writeText(textToCopy);
      copied = true;
    } catch {
      try {
        const textarea = document.createElement("textarea");
        textarea.value = textToCopy;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.top = "-9999px";
        textarea.style.left = "-9999px";
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        copied = document.execCommand("copy");
        document.body.removeChild(textarea);
      } catch {
        copied = false;
      }
    }
  }

  const finalError = isError || (Boolean(textToCopy) && !copied);
  const finalTitle = finalError
    ? (isError ? titleMessage : "コピーに失敗しました")
    : titleMessage;
  const finalDetail = finalError && !isError
    ? "クリップボードへのアクセスが拒否されました"
    : detailMessage;

  const TOAST_HOST_ID = "amazon-short-url-copy-toast-host";
  const existing = document.getElementById(TOAST_HOST_ID);
  if (existing) {
    existing.remove();
  }

  const host = document.createElement("div");
  host.id = TOAST_HOST_ID;
  host.style.position = "fixed";
  host.style.top = "20px";
  host.style.right = "20px";
  host.style.zIndex = "2147483647";
  host.style.pointerEvents = "none";

  const shadow = host.attachShadow({ mode: "open" });

  const style = document.createElement("style");
  style.textContent = `
    .toast {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      max-width: 360px;
      padding: 12px 16px;
      border-radius: 10px;
      background: #1f2937;
      color: #f9fafb;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Hiragino Sans", "Yu Gothic UI", sans-serif;
      font-size: 13px;
      line-height: 1.45;
      box-shadow: 0 10px 25px rgba(0, 0, 0, 0.28);
      border-left: 4px solid ${finalError ? "#ef4444" : "#ff9900"};
      opacity: 0;
      transform: translateY(-8px);
      transition: opacity 0.18s ease, transform 0.18s ease;
    }
    .toast.visible {
      opacity: 1;
      transform: translateY(0);
    }
    .badge {
      flex-shrink: 0;
      width: 20px;
      height: 20px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
      font-size: 12px;
      background: ${finalError ? "#ef4444" : "#10b981"};
      color: #ffffff;
      margin-top: 1px;
    }
    .content {
      min-width: 0;
    }
    .title {
      font-weight: 600;
      margin-bottom: 2px;
    }
    .detail {
      color: #d1d5db;
      font-size: 12px;
      word-break: break-all;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    }
  `;

  const toast = document.createElement("div");
  toast.className = "toast";

  const badge = document.createElement("div");
  badge.className = "badge";
  badge.textContent = finalError ? "!" : "✓";

  const content = document.createElement("div");
  content.className = "content";

  const titleEl = document.createElement("div");
  titleEl.className = "title";
  titleEl.textContent = finalTitle;
  content.appendChild(titleEl);

  if (finalDetail) {
    const detailEl = document.createElement("div");
    detailEl.className = "detail";
    detailEl.textContent = finalDetail;
    content.appendChild(detailEl);
  }

  toast.appendChild(badge);
  toast.appendChild(content);
  shadow.appendChild(style);
  shadow.appendChild(toast);

  (document.body || document.documentElement).appendChild(host);

  requestAnimationFrame(() => {
    toast.classList.add("visible");
  });

  setTimeout(() => {
    toast.classList.remove("visible");
    setTimeout(() => {
      if (host.isConnected) {
        host.remove();
      }
    }, 220);
  }, 2600);
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (!tab || typeof tab.id !== "number") {
    return;
  }

  const isLinkAction = info.menuItemId === MENU_COPY_LINK_ID;
  const isPageAction = info.menuItemId === MENU_COPY_PAGE_ID;
  if (!isLinkAction && !isPageAction) {
    return;
  }

  const targetUrl = isLinkAction ? info.linkUrl : (tab.url || info.pageUrl);
  const resolved = await resolveShortUrl(tab.id, targetUrl, isPageAction);

  try {
    if (resolved) {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: copyAndNotifyInPage,
        args: [resolved.shortUrl, "短縮URLをコピーしました", resolved.shortUrl, false]
      });
    } else {
      const errorMsg = isLinkAction
        ? "リンク先から商品ASINが見つかりませんでした"
        : "このページはAmazonの商品ページではありません";
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: copyAndNotifyInPage,
        args: [null, "短縮URLを作成できませんでした", errorMsg, true]
      });
    }
  } catch (err) {
    console.error("Failed to copy shortened Amazon URL:", err);
  }
});

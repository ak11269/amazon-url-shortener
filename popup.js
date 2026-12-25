import {
  buildShortAmazonUrl,
  extractAsinFromDocument,
  isAmazonUrl,
  shortenAmazonUrl
} from "./url-shortener.js";

const resultSection = document.getElementById("result-section");
const emptySection = document.getElementById("empty-section");
const emptyMessage = document.getElementById("empty-message");
const shortUrlInput = document.getElementById("short-url-input");
const lengthInfo = document.getElementById("length-info");
const copyButton = document.getElementById("copy-button");
const copyBtnText = document.getElementById("copy-btn-text");

let currentShortUrl = "";
let resetTimerId = null;

function showResult(shortUrl, originalUrl) {
  currentShortUrl = shortUrl;
  shortUrlInput.value = shortUrl;

  if (originalUrl && originalUrl.length > shortUrl.length) {
    lengthInfo.textContent = `${originalUrl.length}文字 → ${shortUrl.length}文字`;
    lengthInfo.classList.remove("hidden");
  } else {
    lengthInfo.classList.add("hidden");
  }

  emptySection.classList.add("hidden");
  resultSection.classList.remove("hidden");
}

function showEmpty(message) {
  emptyMessage.textContent = message;
  resultSection.classList.add("hidden");
  emptySection.classList.remove("hidden");
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    shortUrlInput.focus();
    shortUrlInput.select();
    return document.execCommand("copy");
  }
}

function setCopiedState() {
  copyButton.classList.add("copied");
  copyBtnText.textContent = "✓ コピーしました！";

  if (resetTimerId) {
    clearTimeout(resetTimerId);
  }
  resetTimerId = setTimeout(() => {
    copyButton.classList.remove("copied");
    copyBtnText.textContent = "短縮URLをコピー";
  }, 1800);
}

copyButton.addEventListener("click", async () => {
  if (!currentShortUrl) {
    return;
  }
  const ok = await copyText(currentShortUrl);
  if (ok) {
    setCopiedState();
  } else {
    copyBtnText.textContent = "コピーに失敗しました";
  }
});

shortUrlInput.addEventListener("click", () => {
  shortUrlInput.select();
});

async function init() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.url) {
      showEmpty("現在のタブURLを取得できませんでした");
      return;
    }

    const directResult = shortenAmazonUrl(tab.url);
    if (directResult) {
      showResult(directResult.shortUrl, tab.url);
      return;
    }

    if (isAmazonUrl(tab.url) && typeof tab.id === "number") {
      try {
        const [{ result: asin } = {}] = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: extractAsinFromDocument
        });
        if (asin) {
          const hostname = new URL(tab.url).hostname;
          showResult(buildShortAmazonUrl(hostname, asin), tab.url);
          return;
        }
      } catch {
        // Ignore script injection errors
      }
      showEmpty("このAmazonページでは商品ASINが見つかりませんでした");
      return;
    }

    showEmpty("Amazonの商品ページを開いてください");
  } catch {
    showEmpty("ページの読み込み中にエラーが発生しました");
  }
}

init();

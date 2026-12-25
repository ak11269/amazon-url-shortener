/**
 * Amazon URL shortening utilities.
 * Extracts the ASIN from an Amazon product URL and builds the minimal /dp/<ASIN> URL.
 */

export const AMAZON_HOST_PATTERN = /(^|\.)amazon\.(co\.jp|com|co\.uk|de|fr|it|es|ca|com\.au|in|com\.br|com\.mx|nl|se|pl|sg|ae|sa|com\.tr|com\.be|eg)$/i;

export const AMAZON_URL_PATTERNS = [
  "*://*.amazon.co.jp/*",
  "*://*.amazon.com/*",
  "*://*.amazon.co.uk/*",
  "*://*.amazon.de/*",
  "*://*.amazon.fr/*",
  "*://*.amazon.it/*",
  "*://*.amazon.es/*",
  "*://*.amazon.ca/*",
  "*://*.amazon.com.au/*",
  "*://*.amazon.in/*",
  "*://*.amazon.com.br/*",
  "*://*.amazon.com.mx/*",
  "*://*.amazon.nl/*",
  "*://*.amazon.se/*",
  "*://*.amazon.pl/*",
  "*://*.amazon.sg/*",
  "*://*.amazon.ae/*",
  "*://*.amazon.sa/*",
  "*://*.amazon.com.tr/*",
  "*://*.amazon.com.be/*",
  "*://*.amazon.eg/*"
];

const ASIN_PATH_PATTERNS = [
  /\/dp\/product\/([A-Z0-9]{10})(?:[/?#]|$)/i,
  /\/dp\/([A-Z0-9]{10})(?:[/?#]|$)/i,
  /\/gp\/product\/([A-Z0-9]{10})(?:[/?#]|$)/i,
  /\/gp\/aw\/d\/([A-Z0-9]{10})(?:[/?#]|$)/i,
  /\/gp\/offer-listing\/([A-Z0-9]{10})(?:[/?#]|$)/i,
  /\/gp\/video\/detail\/([A-Z0-9]{10})(?:[/?#]|$)/i,
  /\/o\/ASIN\/([A-Z0-9]{10})(?:[/?#]|$)/i,
  /\/exec\/obidos\/ASIN\/([A-Z0-9]{10})(?:[/?#]|$)/i,
  /\/ASIN\/([A-Z0-9]{10})(?:[/?#]|$)/i,
  /\/d\/[^/]+\/([A-Z0-9]{10})(?:[/?#]|$)/i
];

/**
 * Checks whether the given URL belongs to an Amazon domain.
 * @param {string} rawUrl
 * @returns {boolean}
 */
export function isAmazonUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") {
    return false;
  }
  try {
    const parsed = new URL(rawUrl);
    return (
      (parsed.protocol === "https:" || parsed.protocol === "http:") &&
      AMAZON_HOST_PATTERN.test(parsed.hostname)
    );
  } catch {
    return false;
  }
}

/**
 * Extracts a 10-character ASIN from an Amazon URL pathname (or sponsored redirect parameter).
 * @param {URL} parsedUrl
 * @returns {string | null}
 */
export function extractAsinFromParsedUrl(parsedUrl) {
  const pathCandidates = [parsedUrl.pathname];

  // Sponsored product links (/sspa/click?...&url=%2F...%2Fdp%2FB0...) embed the destination path in `url`.
  const redirectParam = parsedUrl.searchParams.get("url");
  if (redirectParam) {
    pathCandidates.push(redirectParam);
  }

  for (const candidate of pathCandidates) {
    for (const pattern of ASIN_PATH_PATTERNS) {
      const match = candidate.match(pattern);
      if (match && match[1]) {
        return match[1].toUpperCase();
      }
    }
  }

  return null;
}

/**
 * Builds the canonical minimal Amazon product URL from a hostname and ASIN.
 * @param {string} hostname
 * @param {string} asin
 * @returns {string}
 */
export function buildShortAmazonUrl(hostname, asin) {
  const normalizedAsin = String(asin).trim().toUpperCase();
  return `https://${hostname}/dp/${normalizedAsin}`;
}

/**
 * Shortens an Amazon product URL to its minimal form: https://<host>/dp/<ASIN>.
 * @param {string} rawUrl
 * @returns {{ shortUrl: string, asin: string, hostname: string } | null}
 */
export function shortenAmazonUrl(rawUrl) {
  if (!isAmazonUrl(rawUrl)) {
    return null;
  }

  const parsed = new URL(rawUrl);
  const asin = extractAsinFromParsedUrl(parsed);
  if (!asin) {
    return null;
  }

  return {
    shortUrl: buildShortAmazonUrl(parsed.hostname, asin),
    asin,
    hostname: parsed.hostname
  };
}

/**
 * DOM fallback extractor to run inside an Amazon tab via chrome.scripting.executeScript.
 * Must remain self-contained (no external closures).
 * @returns {string | null}
 */
export function extractAsinFromDocument() {
  const isValidAsin = (value) => typeof value === "string" && /^[A-Z0-9]{10}$/i.test(value.trim());

  const inputSelectors = [
    'input#ASIN',
    'input[name="ASIN"]',
    'input[name="ASIN.0"]',
    'input[name="idx.asin"]'
  ];

  for (const selector of inputSelectors) {
    const el = document.querySelector(selector);
    if (el && isValidAsin(el.value)) {
      return el.value.trim().toUpperCase();
    }
  }

  const canonical = document.querySelector('link[rel="canonical"]');
  if (canonical && canonical.href) {
    const match = canonical.href.match(/\/dp\/([A-Z0-9]{10})(?:[/?#]|$)/i);
    if (match && match[1]) {
      return match[1].toUpperCase();
    }
  }

  return null;
}

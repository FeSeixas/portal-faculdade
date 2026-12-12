/* Portal Faculdade — Service Worker (PWA Offline Real)
 * Preparado para GitHub Pages (/portal-faculdade/), localhost e iOS Safari.
 */
"use strict";

const CACHE_PREFIX = "portal-faculdade-";
const APP_CACHE = "portal-faculdade-v5";
const CDN_CACHE = "portal-faculdade-cdn-v1";
const ACTIVE_CACHES = new Set([APP_CACHE, CDN_CACHE]);
const NETWORK_TIMEOUT_MS = 6000;

const APP_SHELL_ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./manifest.json",
  "./favicon.svg",
  "./assets/icons/apple-touch-icon.png",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./js/utils.js",
  "./js/storage.js",
  "./js/calculations.js",
  "./js/catalog-zootecnia.js",
  "./js/tab-semesters.js",
  "./js/tab-calendar.js",
  "./js/tab-absences.js",
  "./js/tab-grades.js",
  "./js/tab-events.js",
  "./js/tab-transport.js",
  "./js/tab-progress.js",
  "./js/tab-news.js",
  "./js/app.js"
];

const OPTIONAL_LOCAL_ASSETS = [
  "./data/ufrrj-news.json"
];

const FIREBASE_SDK_URLS = [
  "https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js",
  "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js",
  "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore-compat.js"
];

// Nunca interceptar nem cachear APIs/Auth do Firebase/Google
const BYPASS_EXACT_HOSTS = new Set([
  "firestore.googleapis.com",
  "identitytoolkit.googleapis.com",
  "securetoken.googleapis.com",
  "accounts.google.com",
  "apis.google.com",
  "oauth2.googleapis.com",
  "www.googleapis.com",
  "firebase.googleapis.com",
  "firebaseinstallations.googleapis.com",
  "lh3.googleusercontent.com"
]);

function getScopeUrl() {
  return self.registration && self.registration.scope
    ? self.registration.scope
    : new URL("./", self.location.href).href;
}

function resolveInScope(relPath) {
  return new URL(relPath, getScopeUrl()).href;
}

function shouldBypassHost(hostname) {
  const host = String(hostname || "").toLowerCase();
  if (BYPASS_EXACT_HOSTS.has(host)) return true;
  if (host.endsWith(".firebaseapp.com") || host.endsWith(".web.app")) return true;
  if (host.endsWith(".googleapis.com")) return true;
  return false;
}

function isFirebaseSdkScript(url) {
  return url.hostname === "www.gstatic.com" && url.pathname.startsWith("/firebasejs/");
}

function isNewsFeedRequest(url) {
  return url.pathname.endsWith("/data/ufrrj-news.json");
}

function isLikelyOffline() {
  return typeof self.navigator !== "undefined" && self.navigator.onLine === false;
}

function fetchWithTimeout(request, timeoutMs) {
  if (typeof AbortController === "undefined" || !timeoutMs || timeoutMs <= 0) {
    return fetch(request);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(request, { signal: controller.signal }).finally(() => clearTimeout(timer));
}

async function precacheLocalAsset(cache, relPath, required) {
  const fullUrl = resolveInScope(relPath);
  try {
    const res = await fetch(new Request(fullUrl, { cache: "reload" }));
    if (res && res.ok) {
      await cache.put(fullUrl, res);
      return true;
    }
  } catch (err) {
    // Tenta reaproveitar cópia já existente em cache anterior se o asset for obrigatório
  }

  if (required) {
    const existing = await caches.match(fullUrl);
    if (existing && existing.ok) {
      await cache.put(fullUrl, existing.clone());
      return true;
    }
    throw new Error("Falha ao pré-cachear recurso essencial: " + relPath);
  }
  return false;
}

async function precacheCdnAsset(cache, url) {
  try {
    const res = await fetch(new Request(url, { mode: "cors", cache: "reload" }));
    if (res && (res.ok || res.type === "opaque")) {
      await cache.put(url, res);
      return;
    }
  } catch (err) {
    // Tenta modo no-cors como fallback para CDN estático
  }
  const opaqueRes = await fetch(new Request(url, { mode: "no-cors" }));
  if (opaqueRes && (opaqueRes.ok || opaqueRes.type === "opaque")) {
    await cache.put(url, opaqueRes);
  }
}

async function cloneWithOfflineHeader(cachedResponse) {
  const headers = new Headers(cachedResponse.headers);
  headers.set("X-Portal-Cache", "offline-fallback");
  const body = await cachedResponse.arrayBuffer();
  return new Response(body, {
    status: cachedResponse.status,
    statusText: cachedResponse.statusText,
    headers
  });
}

async function handleNavigationRequest(request) {
  const cache = await caches.open(APP_CACHE);
  const indexUrl = resolveInScope("./index.html");
  const rootUrl = resolveInScope("./");

  const getCachedShell = async () => {
    const direct = await cache.match(request, { ignoreSearch: true });
    if (direct) return direct;
    const idx = await cache.match(indexUrl);
    if (idx) return idx;
    return cache.match(rootUrl);
  };

  const cachedShell = await getCachedShell();
  if (isLikelyOffline() && cachedShell) {
    return cachedShell;
  }

  try {
    const networkRes = cachedShell
      ? await fetchWithTimeout(request, NETWORK_TIMEOUT_MS)
      : await fetch(request);
    if (networkRes && networkRes.ok) {
      await cache.put(indexUrl, networkRes.clone());
      await cache.put(rootUrl, networkRes.clone());
      return networkRes;
    }
    if (cachedShell && (!networkRes || networkRes.status >= 500)) {
      return cachedShell;
    }
    return networkRes;
  } catch (err) {
    if (cachedShell) return cachedShell;
    return new Response(
      "<!DOCTYPE html><html lang=\"pt-BR\"><head><meta charset=\"utf-8\"/><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"/><title>Portal Faculdade — Offline</title></head><body style=\"background:#090d16;color:#f1f5f9;font-family:system-ui,sans-serif;padding:24px;\"><h1>Portal Faculdade</h1><p>Sem conexão com a internet e cache inicial ainda não disponível. Reconecte-se uma vez para ativar o modo offline.</p></body></html>",
      { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } }
    );
  }
}

async function handleNewsFeedRequest(request) {
  const cache = await caches.open(APP_CACHE);
  const cleanNewsUrl = resolveInScope("./data/ufrrj-news.json");

  const getCachedFeed = async () => {
    const byClean = await cache.match(cleanNewsUrl);
    if (byClean) return cloneWithOfflineHeader(byClean);
    const byReq = await cache.match(request, { ignoreSearch: true });
    if (byReq) return cloneWithOfflineHeader(byReq);
    return null;
  };

  const cachedFeed = await getCachedFeed();
  if (isLikelyOffline() && cachedFeed) {
    return cachedFeed;
  }

  try {
    const networkRes = cachedFeed
      ? await fetchWithTimeout(request, NETWORK_TIMEOUT_MS)
      : await fetch(request);
    if (networkRes && networkRes.ok) {
      await cache.put(cleanNewsUrl, networkRes.clone());
      return networkRes;
    }
    if (cachedFeed) return cachedFeed;
    return networkRes;
  } catch (err) {
    if (cachedFeed) return cachedFeed;
    return new Response(
      JSON.stringify({ error: "offline", items: [] }),
      {
        status: 503,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "X-Portal-Cache": "offline-miss"
        }
      }
    );
  }
}

async function handleAppAssetRequest(request) {
  const cache = await caches.open(APP_CACHE);
  const url = new URL(request.url);
  const cleanUrl = url.origin + url.pathname;

  const getCachedAsset = async () => {
    const exact = await cache.match(request);
    if (exact) return exact;
    const byClean = await cache.match(cleanUrl);
    if (byClean) return byClean;
    return cache.match(request, { ignoreSearch: true });
  };

  const cachedAsset = await getCachedAsset();
  if (isLikelyOffline() && cachedAsset) {
    return cachedAsset;
  }

  try {
    const networkRes = cachedAsset
      ? await fetchWithTimeout(request, NETWORK_TIMEOUT_MS)
      : await fetch(request);
    if (networkRes && networkRes.ok) {
      await cache.put(cleanUrl, networkRes.clone());
      return networkRes;
    }
    if (cachedAsset && (!networkRes || networkRes.status >= 500)) {
      return cachedAsset;
    }
    return networkRes;
  } catch (err) {
    if (cachedAsset) return cachedAsset;
    return new Response("", { status: 504, statusText: "Offline" });
  }
}

async function handleFirebaseSdkRequest(request) {
  const cache = await caches.open(CDN_CACHE);
  const cached = await cache.match(request.url) || await cache.match(request);
  if (cached) {
    return cached;
  }

  if (!isLikelyOffline()) {
    try {
      const networkRes = await fetchWithTimeout(request, NETWORK_TIMEOUT_MS);
      if (networkRes && (networkRes.ok || networkRes.type === "opaque")) {
        await cache.put(request.url, networkRes.clone());
        return networkRes;
      }
    } catch (err) {
      // Fallback seguro abaixo
    }
  }

  // Fallback seguro offline: permite inicialização normal do portal em modo local sem erro fatal
  return new Response(
    "/* Firebase SDK offline fallback — Portal Faculdade continua em modo local */\n",
    {
      status: 200,
      headers: {
        "Content-Type": "application/javascript; charset=utf-8",
        "X-Portal-Cache": "firebase-sdk-offline-fallback"
      }
    }
  );
}

self.addEventListener("install", (event) => {
  const isFirstInstall = !self.registration || !self.registration.active;
  event.waitUntil((async () => {
    const appCache = await caches.open(APP_CACHE);
    await Promise.all(APP_SHELL_ASSETS.map((path) => precacheLocalAsset(appCache, path, true)));
    await Promise.allSettled(OPTIONAL_LOCAL_ASSETS.map((path) => precacheLocalAsset(appCache, path, false)));

    const cdnCache = await caches.open(CDN_CACHE);
    await Promise.allSettled(FIREBASE_SDK_URLS.map((url) => precacheCdnAsset(cdnCache, url)));

    if (isFirstInstall) {
      await self.skipWaiting();
    }
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys.map((key) => {
        if (key.startsWith(CACHE_PREFIX) && !ACTIVE_CACHES.has(key)) {
          return caches.delete(key);
        }
        return Promise.resolve();
      })
    );
    await self.clients.claim();
  })());
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (!request || request.method !== "GET") return;

  let url;
  try {
    url = new URL(request.url);
  } catch (err) {
    return;
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") return;

  // Nunca interceptar chamadas de API/autenticação do Firebase/Google
  if (shouldBypassHost(url.hostname)) return;

  // Scripts estáticos versionados do SDK do Firebase (gstatic.com/firebasejs)
  if (isFirebaseSdkScript(url)) {
    event.respondWith(handleFirebaseSdkRequest(request));
    return;
  }

  // Apenas recursos same-origin dentro do escopo do portal
  const scopeUrl = getScopeUrl();
  if (url.origin !== self.location.origin || !url.href.startsWith(scopeUrl)) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(handleNavigationRequest(request));
    return;
  }

  if (isNewsFeedRequest(url)) {
    event.respondWith(handleNewsFeedRequest(request));
    return;
  }

  event.respondWith(handleAppAssetRequest(request));
});

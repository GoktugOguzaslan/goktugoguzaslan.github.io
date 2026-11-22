/**
 * Göktuğ Oğuzaslan (@Jung1330) — Personal Hub
 * Features:
 * 1. Clipboard Copy with Toast Notifications (Discord)
 * 2. Floating Bottom-Right Spotify Now Playing Widget via Cloudflare Worker
 */

(function () {
  'use strict';

  const SPOTIFY_WORKER_URL = 'https://ancient-butterfly-681a.goktugoguzaslan55.workers.dev';

  /* ==========================================================================
     1. TOAST & CLIPBOARD COPY
     ========================================================================== */
  function showToast(message, duration = 3000) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    toast.setAttribute('aria-hidden', 'false');
    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(() => {
      toast.classList.remove('show');
      toast.setAttribute('aria-hidden', 'true');
    }, duration);
  }

  function copyToClipboard(text, label) {
    const onSuccess = () => {
      if (label && label.toLowerCase().includes('discord')) {
        showToast('Discord kopyalandı: ' + text);
      } else {
        showToast('Kopyalandı: ' + text);
      }
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(onSuccess).catch(() => fallbackCopy(text, onSuccess));
    } else {
      fallbackCopy(text, onSuccess);
    }
  }

  function fallbackCopy(text, callback) {
    const input = document.createElement('input');
    input.value = text;
    document.body.appendChild(input);
    input.select();
    try {
      document.execCommand('copy');
      callback();
    } catch (err) {
      showToast('Kopyalama başarısız oldu');
    }
    document.body.removeChild(input);
  }

  document.addEventListener('click', (e) => {
    const copyBtn = e.target.closest('[data-copy]');
    if (!copyBtn) return;
    const text = copyBtn.getAttribute('data-copy');
    const label = copyBtn.getAttribute('data-label') || copyBtn.getAttribute('title') || '';
    if (text) copyToClipboard(text, label);
  });

  /* ==========================================================================
     2. CLOUDFLARE WORKER -> SPOTIFY NOW PLAYING ENGINE
     ========================================================================== */
  const statusTextEl = document.getElementById('spotify-status-text');
  const eqEl = document.getElementById('spotify-eq');
  const albumArtEl = document.getElementById('spotify-album-art');
  const trackNameEl = document.getElementById('spotify-track-name');
  const artistNameEl = document.getElementById('spotify-artist-name');
  const openLinkEl = document.getElementById('spotify-open-link');
  const progressFillEl = document.getElementById('spotify-progress-fill');
  const timeCurrentEl = document.getElementById('spotify-time-current');
  const timeTotalEl = document.getElementById('spotify-time-total');

  let currentPlayback = {
    isPlaying: false,
    progressMs: 0,
    durationMs: 0,
    lastSyncTime: 0
  };

  function formatMs(ms) {
    if (!ms || ms < 0) return '0:00';
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
  }

  async function fetchNowPlayingFromWorker() {
    const endpoint = (SPOTIFY_WORKER_URL || '').trim();
    if (!endpoint) return;

    try {
      const res = await fetch(endpoint, { cache: 'no-store' });
      if (!res.ok) throw new Error('Worker yanıt vermedi');
      const data = await res.json();

      if (!data || data.configured === false || !data.trackName) {
        if (statusTextEl) statusTextEl.textContent = 'Spotify · Çevrimdışı';
        if (trackNameEl) trackNameEl.textContent = 'Şu an şarkı çalmıyor';
        if (artistNameEl) artistNameEl.textContent = 'Jung1330';
        if (eqEl) eqEl.classList.remove('playing');
        return;
      }

      let statusLabel = 'Son Dinlenen';
      if (data.status === 'playing' || data.isPlaying) {
        statusLabel = 'Şu An Dinliyor';
      } else if (data.status === 'paused') {
        statusLabel = 'Duraklatıldı';
      }

      if (statusTextEl) statusTextEl.textContent = statusLabel;
      if (eqEl) eqEl.classList.toggle('playing', Boolean(data.isPlaying));
      if (albumArtEl && data.albumArt) albumArtEl.src = data.albumArt;
      if (trackNameEl) {
        trackNameEl.textContent = data.trackName;
        trackNameEl.href = data.trackUrl || 'https://open.spotify.com/user/wrqmtfc26w5wruh2lydkuy85x';
      }
      if (artistNameEl) artistNameEl.textContent = data.artistName || '';
      if (openLinkEl && data.trackUrl) openLinkEl.href = data.trackUrl;

      currentPlayback = {
        isPlaying: Boolean(data.isPlaying),
        progressMs: data.progressMs || 0,
        durationMs: data.durationMs || 0,
        lastSyncTime: Date.now()
      };

      renderPlaybackProgress();
    } catch (err) {
      // Keep last known state on transient error
    }
  }

  function renderPlaybackProgress() {
    if (!currentPlayback.durationMs) return;
    let effectiveProgress = currentPlayback.progressMs;
    if (currentPlayback.isPlaying) {
      effectiveProgress += Date.now() - currentPlayback.lastSyncTime;
    }
    if (effectiveProgress > currentPlayback.durationMs) {
      effectiveProgress = currentPlayback.durationMs;
    }
    const pct = Math.min(100, Math.max(0, (effectiveProgress / currentPlayback.durationMs) * 100));
    if (progressFillEl) progressFillEl.style.width = `${pct.toFixed(1)}%`;
    if (timeCurrentEl) timeCurrentEl.textContent = formatMs(effectiveProgress);
    if (timeTotalEl) timeTotalEl.textContent = formatMs(currentPlayback.durationMs);
  }

  setInterval(renderPlaybackProgress, 1000);
  setInterval(fetchNowPlayingFromWorker, 15000);
  fetchNowPlayingFromWorker();
})();

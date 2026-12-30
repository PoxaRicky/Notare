/* Notare · Galeria e Busca da Conversa · Henrique (@PoxaRicky) · MIT */
(function (global) {
  'use strict';

  const TABS = [
    { id: 'media', label: 'Mídia', icon: 'image' },
    { id: 'documents', label: 'Documentos', icon: 'file' },
    { id: 'links', label: 'Links', icon: 'link' },
    { id: 'search', label: 'Mensagens', icon: 'search' }
  ];

  const TAB_ALIASES = {
    media: 'media',
    midia: 'media',
    mídia: 'media',
    documents: 'documents',
    documentos: 'documents',
    docs: 'documents',
    links: 'links',
    search: 'search',
    busca: 'search',
    mensagens: 'search',
    messages: 'search'
  };

  const MEDIA_FILTERS = [
    { id: 'all', label: 'Tudo' },
    { id: 'image', label: 'Imagens' },
    { id: 'video', label: 'Vídeos' },
    { id: 'audio', label: 'Áudios' }
  ];

  const KIND_LABELS = {
    image: 'Imagem',
    audio: 'Áudio',
    video: 'Vídeo',
    document: 'Documento',
    sticker: 'Figurinha',
    location: 'Localização',
    contact: 'Contato',
    vcard: 'Contato',
    reaction: 'Reação'
  };

  const SVG_PATHS = {
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
    video: '<path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"/><rect x="2" y="6" width="14" height="12" rx="2"/>',
    play: '<polygon points="6 3 20 12 6 21 6 3"/>',
    audio: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/>',
    file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    external: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    jump: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    sort: '<path d="m3 16 4 4 4-4"/><path d="M7 20V4"/><path d="m21 8-4-4-4 4"/><path d="M17 4v16"/>',
    prev: '<path d="m15 18-6-6 6-6"/>',
    next: '<path d="m9 18 6-6-6-6"/>',
    contact: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="M12 8v4"/><path d="M12 16h.01"/>'
  };

  function iconSvg(name, size) {
    const s = size || 16;
    return (
      '<svg class="nt-gal-ico" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" ' +
      'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" ' +
      'stroke-linejoin="round" aria-hidden="true">' + (SVG_PATHS[name] || '') + '</svg>'
    );
  }

  function esc(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, function (c) {
      return '&#' + c.charCodeAt(0) + ';';
    });
  }

  function fold(str) {
    return String(str == null ? '' : str)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  }

  function safeTimestamp(m) {
    const raw = m.at != null ? m.at : (m.createdAt != null ? m.createdAt : m.timestamp);
    if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
      return raw < 1e11 ? raw * 1000 : raw;
    }
    if (typeof raw === 'string' && raw.trim()) {
      const asNum = Number(raw);
      if (Number.isFinite(asNum) && asNum > 0) return asNum < 1e11 ? asNum * 1000 : asNum;
      const parsed = Date.parse(raw);
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    }
    return 0;
  }

  function makeFormatter(opts) {
    try {
      return new Intl.DateTimeFormat('pt-BR', Object.assign({ timeZone: 'America/Bahia' }, opts));
    } catch (_) {
      return new Intl.DateTimeFormat('pt-BR', opts);
    }
  }

  const fmtDateTime = makeFormatter({ dateStyle: 'short', timeStyle: 'short' });
  const fmtMonth = makeFormatter({ month: 'long', year: 'numeric' });
  const fmtDayKey = (function () {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bahia', year: 'numeric', month: '2-digit', day: '2-digit' });
    } catch (_) {
      return new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' });
    }
  })();

  function formatDateTime(ts) {
    if (!ts) return 'Sem data';
    try {
      return fmtDateTime.format(new Date(ts));
    } catch (_) {
      return '';
    }
  }

  function formatGroupLabel(ts) {
    if (!ts) return 'Sem data';
    try {
      const now = Date.now();
      const key = fmtDayKey.format(new Date(ts));
      if (key === fmtDayKey.format(new Date(now))) return 'Hoje';
      if (key === fmtDayKey.format(new Date(now - 86400000))) return 'Ontem';
      const label = fmtMonth.format(new Date(ts));
      return label.charAt(0).toUpperCase() + label.slice(1);
    } catch (_) {
      return 'Recentes';
    }
  }

  function formatSize(size) {
    const n = Number(size);
    if (!Number.isFinite(n) || n <= 0) return '';
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return Math.max(1, Math.round(n / 1024)) + ' KB';
    return (n / (1024 * 1024)).toFixed(1).replace('.', ',') + ' MB';
  }

  /**
   * Guard local media URLs strictly:
   * - Allows ONLY same-origin relative paths starting with single '/' (no '//', no '\\', no control chars, no '..').
   * - Rejects http:, https:, javascript:, data:, blob:, vbscript:, file:, protocol-relative URLs.
   * - Falls back to '/api/media/' + encodeURIComponent(id) ONLY when media.url is absent/empty and media.id is safe.
   */
  function guardMediaUrl(media) {
    if (!media || typeof media !== 'object') {
      return { url: '', blocked: false };
    }
    const hasExplicitUrl = media.url != null && String(media.url).trim() !== '';
    if (hasExplicitUrl) {
      const raw = String(media.url).trim();
      if (
        !/^\/(?!\/)/.test(raw) ||
        /[\\\u0000-\u001f\u007f\s<>'"]/.test(raw) ||
        /(^|\/)\.\.(\/|$)/.test(raw) ||
        /%2e%2e|%2f|%5c/i.test(raw)
      ) {
        return { url: '', blocked: true };
      }
      try {
        const base =
          global.location && /^https?:$/.test(global.location.protocol) && global.location.origin !== 'null'
            ? global.location.origin
            : 'http://127.0.0.1';
        const resolved = new URL(raw, base);
        if (resolved.origin !== base) return { url: '', blocked: true };
        if (/(^|\/)\.\.(\/|$)/.test(resolved.pathname)) return { url: '', blocked: true };
        return { url: resolved.pathname + resolved.search, blocked: false };
      } catch (_) {
        return { url: '', blocked: true };
      }
    }
    if (media.id != null && String(media.id).trim() !== '') {
      const id = String(media.id).trim();
      if (/^[A-Za-z0-9._-]{1,160}$/.test(id) && id !== '.' && id !== '..') {
        return { url: '/api/media/' + encodeURIComponent(id), blocked: false };
      }
      return { url: '', blocked: true };
    }
    return { url: '', blocked: false };
  }

  /**
   * Guard external links extracted from text:
   * - Allows ONLY valid http: and https: URLs with a valid hostname and no embedded credentials.
   * - Rejects javascript:, data:, vbscript:, file:, ftp:, blob:, mailto:, tel:, control chars.
   */
  function guardExternalLink(rawCandidate) {
    if (typeof rawCandidate !== 'string') return null;
    let clean = rawCandidate.trim().replace(/^[<("'\[]+/, '');
    // Strip unbalanced trailing punctuation
    while (clean.length > 0 && /[.,;:!?'"\u201d\u2019>]$/.test(clean)) {
      clean = clean.slice(0, -1);
    }
    while (clean.endsWith(')') && (clean.split('(').length - 1) < (clean.split(')').length - 1)) {
      clean = clean.slice(0, -1);
    }
    while (clean.endsWith(']') && (clean.split('[').length - 1) < (clean.split(']').length - 1)) {
      clean = clean.slice(0, -1);
    }
    if (!clean || /[\u0000-\u001f\u007f\s<>]/.test(clean)) return null;

    let candidate = clean;
    if (/^www\./i.test(candidate)) {
      candidate = 'https://' + candidate;
    }
    if (!/^https?:\/\//i.test(candidate)) return null;

    try {
      const parsed = new URL(candidate);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
      if (parsed.username || parsed.password) return null;
      const host = parsed.hostname || '';
      if (!host || host.length > 253) return null;
      // Must look like a valid domain (with dot) or localhost/IPv4
      const validHost =
        host === 'localhost' ||
        /^\d{1,3}(\.\d{1,3}){3}$/.test(host) ||
        (/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(host) && !host.startsWith('.') && !host.endsWith('.'));
      if (!validHost) return null;
      return {
        href: parsed.href,
        host: host.toLowerCase(),
        display: clean
      };
    } catch (_) {
      return null;
    }
  }

  function extractSafeLinks(text) {
    const raw = String(text || '');
    if (!raw) return [];
    const regex = /(?:https?:\/\/|www\.)[^\s<>"'\u201c\u201d]+/gi;
    const found = [];
    const seen = new Set();
    let match;
    while ((match = regex.exec(raw)) !== null) {
      const safe = guardExternalLink(match[0]);
      if (safe && !seen.has(safe.href)) {
        seen.add(safe.href);
        found.push(safe);
      }
    }
    return found;
  }

  function parseVcard(text) {
    const raw = String(text || '').trim();
    if (!raw) return { fn: '', tels: [] };
    const lines = raw.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    let fn = '';
    const tels = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!fn && /^FN[:;]/i.test(line)) {
        fn = line.replace(/^FN[^:]*:/i, '').trim();
      } else if (/^TEL[:;]/i.test(line)) {
        const tel = line.replace(/^TEL[^:]*:/i, '').trim();
        if (tel) tels.push(tel);
      }
    }
    return { fn: fn, tels: tels };
  }

  function authorOf(m) {
    const snap = typeof m.authorName === 'string' ? m.authorName.trim() : '';
    const job = typeof m.authorJobTitle === 'string' ? m.authorJobTitle.trim() : '';
    if (m.direction === 'note') return snap || 'Equipe';
    if (m.direction === 'in') return snap || 'Cliente';
    if (snap) {
      if (snap === 'Atendimento automático') return snap;
      return job ? snap + ' - ' + job : snap;
    }
    if (m.userId) return 'Equipe';
    return m.imported ? 'WhatsApp da unidade' : 'Atendimento automático';
  }

  function directionLabel(m) {
    if (m.direction === 'note') return 'Nota interna';
    if (m.direction === 'in') return 'Cliente';
    if (m.direction === 'out' && !m.userId && (!m.authorName || String(m.authorName).trim() === 'Atendimento automático')) {
      return m.imported ? 'WhatsApp' : 'Automático';
    }
    return 'Equipe';
  }

  function docExtension(name, mime, isContact) {
    if (isContact) return 'VCF';
    const cleanName = String(name || '').trim();
    const dot = cleanName.lastIndexOf('.');
    if (dot > 0 && dot < cleanName.length - 1) {
      const ext = cleanName.slice(dot + 1).replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
      if (ext && ext.length <= 5) return ext;
    }
    if (mime === 'application/pdf') return 'PDF';
    if (/wordprocessingml|msword/.test(mime)) return 'DOC';
    if (/spreadsheetml|excel/.test(mime)) return 'XLS';
    if (/presentationml|powerpoint/.test(mime)) return 'PPT';
    if (mime === 'text/plain') return 'TXT';
    if (mime === 'text/csv') return 'CSV';
    if (/zip|rar|7z/.test(mime)) return 'ZIP';
    if (/svg/.test(mime)) return 'SVG';
    return 'ARQ';
  }

  /**
   * Classify ONLY the passed authorized loaded messages into media, documents, links, and searchable messages.
   */
  function classifyMessages(rawMessages) {
    const list = Array.isArray(rawMessages) ? rawMessages : [];
    const media = [];
    const documents = [];
    const links = [];
    const messages = [];

    for (let i = 0; i < list.length; i++) {
      const m = list[i];
      if (!m || typeof m !== 'object') continue;
      if (m.deletedAt) continue;

      const messageId = m.id != null && String(m.id).trim() !== '' ? String(m.id) : '';
      const at = safeTimestamp(m);
      const author = authorOf(m);
      const dir = m.direction === 'in' || m.direction === 'out' || m.direction === 'note' ? m.direction : 'in';
      const dirTag = directionLabel(m);
      const text = typeof m.text === 'string' ? m.text : '';
      const kind = typeof m.kind === 'string' ? m.kind.trim().toLowerCase() : '';
      const att = m.media && typeof m.media === 'object' ? m.media : null;
      const mime = att && typeof att.mime === 'string' ? att.mime.split(';')[0].trim().toLowerCase() : '';
      const isContact = kind === 'contact' || kind === 'vcard' || /vcard/i.test(mime);
      const guarded = guardMediaUrl(att);
      const attName = att && typeof att.name === 'string' && att.name.trim() ? att.name.trim() : '';
      const attSize = att ? Number(att.size) || 0 : 0;

      let attachmentSummary = '';
      if (isContact) {
        const vc = parseVcard(text);
        attachmentSummary = vc.fn ? 'Contato: ' + vc.fn : 'Cartão de contato';
      } else if (attName) {
        attachmentSummary = attName;
      } else if (kind && KIND_LABELS[kind]) {
        attachmentSummary = KIND_LABELS[kind];
      }

      // Searchable message record (only non-deleted loaded messages)
      const searchEntry = {
        key: 'msg-' + i + '-' + messageId,
        index: i,
        messageId: messageId,
        at: at,
        author: author,
        direction: dir,
        dirTag: dirTag,
        text: text,
        kind: kind,
        isContact: isContact,
        attachmentSummary: attachmentSummary,
        imported: !!m.imported,
        searchBlob: fold([author, text, attName, attachmentSummary, dirTag, KIND_LABELS[kind] || ''].join(' '))
      };
      messages.push(searchEntry);

      // Media vs Document classification
      const isInlineImage = /^image\/(png|jpeg|jpg|gif|webp)$/i.test(mime);
      const isVideoMime = /^video\/(mp4|webm|quicktime|3gpp|x-matroska)$/i.test(mime);
      const isPlayableVideo = /^video\/(mp4|webm)$/i.test(mime);
      const isAudioMime = mime.startsWith('audio/');
      const isSvg = mime === 'image/svg+xml';

      if (!isContact && !isSvg && (isInlineImage || kind === 'image' || kind === 'sticker')) {
        const isSticker = kind === 'sticker';
        media.push({
          key: 'med-' + i + '-' + messageId,
          index: i,
          messageId: messageId,
          at: at,
          author: author,
          direction: dir,
          dirTag: dirTag,
          mediaType: 'image',
          isSticker: isSticker,
          name: attName || (isSticker ? 'Figurinha' : 'Imagem'),
          caption: text,
          mime: mime,
          size: attSize,
          url: isInlineImage || !mime ? guarded.url : '',
          blocked: guarded.blocked,
          recoverable: !!m.recoverable,
          searchBlob: fold([attName, text, author, isSticker ? 'figurinha' : 'imagem'].join(' '))
        });
      } else if (!isContact && (isVideoMime || kind === 'video')) {
        media.push({
          key: 'med-' + i + '-' + messageId,
          index: i,
          messageId: messageId,
          at: at,
          author: author,
          direction: dir,
          dirTag: dirTag,
          mediaType: 'video',
          playable: isPlayableVideo || !mime,
          name: attName || 'Vídeo',
          caption: text,
          mime: mime,
          size: attSize,
          url: guarded.url,
          blocked: guarded.blocked,
          recoverable: !!m.recoverable,
          searchBlob: fold([attName, text, author, 'video vídeo'].join(' '))
        });
      } else if (!isContact && (isAudioMime || kind === 'audio')) {
        media.push({
          key: 'med-' + i + '-' + messageId,
          index: i,
          messageId: messageId,
          at: at,
          author: author,
          direction: dir,
          dirTag: dirTag,
          mediaType: 'audio',
          name: attName || 'Áudio',
          caption: text,
          mime: mime,
          size: attSize,
          url: guarded.url,
          blocked: guarded.blocked,
          recoverable: !!m.recoverable,
          searchBlob: fold([attName, text, author, 'audio áudio voz'].join(' '))
        });
      } else if (isContact || kind === 'document' || att) {
        const vc = isContact ? parseVcard(text) : null;
        const ext = docExtension(attName, mime, isContact);
        const docTitle = isContact
          ? (vc && vc.fn ? 'Contato · ' + vc.fn : (attName || 'Cartão de contato'))
          : (attName || 'Documento');
        documents.push({
          key: 'doc-' + i + '-' + messageId,
          index: i,
          messageId: messageId,
          at: at,
          author: author,
          direction: dir,
          dirTag: dirTag,
          isContact: isContact,
          vcard: vc,
          ext: ext,
          name: docTitle,
          downloadName: attName || (isContact ? 'contato.vcf' : 'documento'),
          caption: isContact ? (vc && vc.tels.length ? vc.tels.join(' · ') : '') : text,
          mime: mime,
          isPdf: mime === 'application/pdf',
          size: attSize,
          url: guarded.url,
          blocked: guarded.blocked,
          recoverable: !!m.recoverable,
          searchBlob: fold([docTitle, attName, text, vc ? vc.fn + ' ' + vc.tels.join(' ') : '', author, ext, mime].join(' '))
        });
      }

      // Links extraction from non-deleted text (skip raw vCard payloads)
      if (text && !isContact) {
        const extracted = extractSafeLinks(text);
        for (let j = 0; j < extracted.length; j++) {
          const lnk = extracted[j];
          links.push({
            key: 'lnk-' + i + '-' + j + '-' + messageId,
            index: i,
            messageId: messageId,
            at: at,
            author: author,
            direction: dir,
            dirTag: dirTag,
            href: lnk.href,
            host: lnk.host,
            display: lnk.display,
            snippet: text,
            searchBlob: fold([lnk.host, lnk.href, text, author].join(' '))
          });
        }
      }
    }

    return {
      totalMessages: messages.length,
      media: media,
      documents: documents,
      links: links,
      messages: messages
    };
  }

  function highlightText(text, query) {
    const raw = String(text == null ? '' : text);
    const term = String(query == null ? '' : query).trim();
    if (!term || !raw) return esc(raw);

    // Accent-insensitive matching while preserving original characters
    const foldedTerm = fold(term);
    if (!foldedTerm) return esc(raw);

    // Map each character index in original string to its folded sequence
    const chars = Array.from(raw);
    let foldedFull = '';
    const map = [];
    for (let i = 0; i < chars.length; i++) {
      const f = fold(chars[i]);
      for (let k = 0; k < f.length; k++) {
        map.push(i);
      }
      foldedFull += f;
    }

    const ranges = [];
    let pos = 0;
    while (pos <= foldedFull.length - foldedTerm.length) {
      const hit = foldedFull.indexOf(foldedTerm, pos);
      if (hit === -1) break;
      const startChar = map[hit];
      const endChar = map[hit + foldedTerm.length - 1] + 1;
      if (ranges.length && startChar <= ranges[ranges.length - 1][1]) {
        ranges[ranges.length - 1][1] = Math.max(ranges[ranges.length - 1][1], endChar);
      } else {
        ranges.push([startChar, endChar]);
      }
      pos = hit + foldedTerm.length;
    }

    if (!ranges.length) return esc(raw);
    let out = '';
    let cursor = 0;
    for (let r = 0; r < ranges.length; r++) {
      const segStart = ranges[r][0];
      const segEnd = ranges[r][1];
      if (segStart > cursor) out += esc(chars.slice(cursor, segStart).join(''));
      out += '<mark class="nt-gal-hl">' + esc(chars.slice(segStart, segEnd).join('')) + '</mark>';
      cursor = segEnd;
    }
    if (cursor < chars.length) out += esc(chars.slice(cursor).join(''));
    return out;
  }

  function truncateSnippet(text, query, maxLen) {
    const raw = String(text || '').trim();
    const limit = maxLen || 220;
    if (raw.length <= limit) return raw;
    const term = fold(query || '').trim();
    if (term) {
      const idx = fold(raw).indexOf(term);
      if (idx > 60) {
        const start = Math.max(0, idx - 50);
        const end = Math.min(raw.length, start + limit);
        return '…' + raw.slice(start, end) + (end < raw.length ? '…' : '');
      }
    }
    return raw.slice(0, limit) + '…';
  }

  function getFocusable(container) {
    if (!container) return [];
    const nodes = container.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), audio[controls], video[controls], [tabindex]:not([tabindex="-1"])'
    );
    const out = [];
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      if (el.hidden || el.closest('[hidden]')) continue;
      if (el.offsetParent === null && getComputedStyle(el).position !== 'fixed') continue;
      out.push(el);
    }
    return out;
  }

  // Runtime state (strictly cleared on close)
  let rootEl = null;
  let state = null;
  let returnFocusEl = null;
  let viewerReturnFocusEl = null;
  let toastTimer = null;
  let prevBodyOverflow = '';
  let bodyLocked = false;
  let keydownBound = null;

  function resetState() {
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    state = null;
    viewerReturnFocusEl = null;
  }

  function clearDomMedia(container) {
    if (!container) return;
    const mediaEls = container.querySelectorAll('audio, video');
    for (let i = 0; i < mediaEls.length; i++) {
      try {
        mediaEls[i].pause();
        mediaEls[i].removeAttribute('src');
        mediaEls[i].load();
      } catch (_) {}
    }
    const imgs = container.querySelectorAll('img, iframe');
    for (let i = 0; i < imgs.length; i++) {
      try {
        imgs[i].removeAttribute('src');
      } catch (_) {}
    }
  }

  function sortItems(items, order) {
    const copy = items.slice();
    copy.sort(function (a, b) {
      const diff = order === 'oldest' ? (a.at - b.at) : (b.at - a.at);
      if (diff !== 0) return diff;
      return order === 'oldest' ? (a.index - b.index) : (b.index - a.index);
    });
    return copy;
  }

  function filterByQuery(items, query) {
    const q = fold(query || '').trim();
    if (!q) return items;
    const tokens = q.split(/\s+/).filter(Boolean);
    return items.filter(function (item) {
      for (let i = 0; i < tokens.length; i++) {
        if (item.searchBlob.indexOf(tokens[i]) === -1) return false;
      }
      return true;
    });
  }

  function getFilteredCounts() {
    if (!state) return { media: 0, documents: 0, links: 0, search: 0 };
    return {
      media: filterByQuery(state.data.media, state.query).length,
      documents: filterByQuery(state.data.documents, state.query).length,
      links: filterByQuery(state.data.links, state.query).length,
      search: filterByQuery(state.data.messages, state.query).length
    };
  }

  function getActiveMediaList() {
    if (!state) return [];
    let list = filterByQuery(state.data.media, state.query);
    if (state.mediaFilter !== 'all') {
      list = list.filter(function (item) { return item.mediaType === state.mediaFilter; });
    }
    return sortItems(list, state.sort);
  }

  function getVisualMediaList() {
    return getActiveMediaList().filter(function (item) {
      return (item.mediaType === 'image' || (item.mediaType === 'video' && item.playable)) && !!item.url;
    });
  }

  function announce(msg, showToast) {
    if (!rootEl) return;
    const live = rootEl.querySelector('#nt-gal-live');
    if (live) {
      live.textContent = '';
      live.textContent = msg;
    }
    if (showToast) {
      const toast = rootEl.querySelector('#nt-gal-toast');
      if (toast) {
        toast.textContent = msg;
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(function () {
          if (toast) toast.textContent = '';
        }, 2400);
      }
    }
  }

  function copyLink(text) {
    if (!text) return;
    const done = function () { announce('Link copiado', true); };
    if (global.navigator && global.navigator.clipboard && typeof global.navigator.clipboard.writeText === 'function') {
      global.navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text, done); });
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, done) {
    try {
      const ta = global.document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      global.document.body.appendChild(ta);
      ta.select();
      const ok = global.document.execCommand && global.document.execCommand('copy');
      ta.remove();
      if (ok) done();
      else announce('Não foi possível copiar automaticamente', true);
    } catch (_) {
      announce('Não foi possível copiar automaticamente', true);
    }
  }

  function jumpBtnHtml(messageId, compact) {
    if (!state || typeof state.onJump !== 'function' || !messageId) return '';
    return (
      '<button type="button" class="nt-gal-btn' + (compact ? ' is-sm' : '') + '" ' +
      'data-gal-action="jump" data-msg-id="' + esc(messageId) + '" ' +
      'aria-label="Ver mensagem na conversa">' +
      iconSvg('jump', 14) + '<span>' + (compact ? 'Ver' : 'Ver na conversa') + '</span></button>'
    );
  }

  function renderEmptyHtml(iconName, heading, body, showClear) {
    return (
      '<div class="nt-gal-empty" role="status">' +
      '<div class="nt-gal-empty-ico" aria-hidden="true">' + iconSvg(iconName, 24) + '</div>' +
      '<h3>' + esc(heading) + '</h3>' +
      '<p>' + esc(body) + '</p>' +
      (showClear ? '<button type="button" class="nt-gal-btn is-primary" data-gal-action="clearSearch">Limpar busca</button>' : '') +
      '</div>'
    );
  }

  function renderMediaTab() {
    const allFiltered = filterByQuery(state.data.media, state.query);
    const items = getActiveMediaList();
    if (!items.length) {
      if (state.query.trim()) {
        return renderEmptyHtml(
          'search',
          'Nenhuma mídia encontrada',
          'Nenhuma imagem, vídeo ou áudio carregado corresponde a "' + state.query.trim() + '".',
          true
        );
      }
      if (state.mediaFilter !== 'all' && allFiltered.length > 0) {
        return renderEmptyHtml(
          'image',
          'Nada neste filtro',
          'Não há itens deste tipo entre as mídias carregadas desta conversa.',
          false
        );
      }
      return renderEmptyHtml(
        'image',
        'Sem mídias nesta conversa',
        'Fotos, vídeos, figurinhas e áudios das mensagens carregadas aparecerão aqui.',
        false
      );
    }

    // Group items by date bucket while preserving visual grid for image/video and cards for audio
    const groups = [];
    const byLabel = new Map();
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const lbl = formatGroupLabel(it.at);
      if (!byLabel.has(lbl)) {
        const g = { label: lbl, visual: [], audio: [] };
        byLabel.set(lbl, g);
        groups.push(g);
      }
      const bucket = byLabel.get(lbl);
      if (it.mediaType === 'audio') bucket.audio.push(it);
      else bucket.visual.push(it);
    }

    let html = '';
    for (let g = 0; g < groups.length; g++) {
      const grp = groups[g];
      const total = grp.visual.length + grp.audio.length;
      html += '<section class="nt-gal-group" aria-label="' + esc(grp.label) + '">';
      html += '<div class="nt-gal-group-head"><h3 class="nt-gal-group-title">' + esc(grp.label) + '</h3><span class="nt-gal-row-date">' + total + (total === 1 ? ' item' : ' itens') + '</span></div>';

      if (grp.visual.length) {
        html += '<div class="nt-gal-media-grid">';
        for (let i = 0; i < grp.visual.length; i++) {
          const item = grp.visual[i];
          const canPreview = !!item.url && (item.mediaType === 'image' || item.playable);
          let thumbInner = '';
          if (item.url && item.mediaType === 'image') {
            thumbInner = '<img class="nt-gal-thumb-img" loading="lazy" src="' + esc(item.url) + '" alt="' + esc(item.name) + '">';
          } else if (item.url && item.mediaType === 'video' && item.playable) {
            thumbInner =
              '<video class="nt-gal-thumb-video" preload="metadata" muted playsinline src="' + esc(item.url) + '"></video>' +
              '<span class="nt-gal-play-badge" aria-hidden="true">' + iconSvg('play', 18) + '</span>';
          } else {
            thumbInner =
              '<div class="nt-gal-thumb-fallback">' +
              iconSvg(item.blocked ? 'shield' : (item.mediaType === 'video' ? 'video' : 'image'), 22) +
              '<span>' + (item.blocked ? 'URL bloqueada' : 'Prévia indisponível') + '</span>' +
              '</div>';
          }

          const badge = item.mediaType === 'video'
            ? '<span class="nt-gal-media-badge">Vídeo</span>'
            : (item.isSticker ? '<span class="nt-gal-media-badge">Figurinha</span>' : '');

          const metaParts = [item.author, formatDateTime(item.at)];
          if (item.size) metaParts.push(formatSize(item.size));

          html +=
            '<article class="nt-gal-media-card">' +
            '<button type="button" class="nt-gal-thumb-btn" ' +
            (canPreview ? 'data-gal-action="preview" data-item-key="' + esc(item.key) + '"' : 'disabled') +
            ' aria-label="' + esc(canPreview ? 'Ampliar ' + item.name : item.name) + '">' +
            thumbInner + badge +
            '</button>' +
            '<div class="nt-gal-media-info">' +
            '<div class="nt-gal-media-name" title="' + esc(item.name) + '">' + highlightText(item.name, state.query) + '</div>' +
            '<div class="nt-gal-media-meta" title="' + esc(metaParts.join(' · ')) + '">' + esc(metaParts.join(' · ')) + '</div>' +
            '<div class="nt-gal-card-actions">' +
            jumpBtnHtml(item.messageId, true) +
            (item.url
              ? '<a class="nt-gal-btn is-sm" href="' + esc(item.url) + '" download="' + esc(item.name) + '" aria-label="Baixar ' + esc(item.name) + '">' + iconSvg('download', 13) + '<span>Baixar</span></a>'
              : '') +
            '</div>' +
            '</div>' +
            '</article>';
        }
        html += '</div>';
      }

      if (grp.audio.length) {
        html += '<div class="nt-gal-list">';
        for (let i = 0; i < grp.audio.length; i++) {
          const item = grp.audio[i];
          const meta = [item.author, formatSize(item.size)].filter(Boolean).join(' · ');
          html +=
            '<article class="nt-gal-row-card">' +
            '<div class="nt-gal-row-top">' +
            '<span class="nt-gal-icon-box is-accent" aria-hidden="true">' + iconSvg('audio', 18) + '</span>' +
            '<div class="nt-gal-row-content">' +
            '<div class="nt-gal-row-head">' +
            '<span class="nt-gal-row-title">' + highlightText(item.name, state.query) + '</span>' +
            '<span class="nt-gal-row-date">' + esc(formatDateTime(item.at)) + '</span>' +
            '</div>' +
            '<div class="nt-gal-row-sub">' + esc(meta) + '</div>' +
            (item.caption ? '<p class="nt-gal-snippet">' + highlightText(truncateSnippet(item.caption, state.query, 180), state.query) + '</p>' : '') +
            '</div>' +
            '</div>' +
            (item.url
              ? '<div class="nt-gal-audio-bar"><audio controls preload="none" src="' + esc(item.url) + '"></audio>' +
                '<button type="button" class="nt-gal-btn is-sm nt-gal-num" data-gal-action="audioSpeed" data-speed="1" title="Alterar velocidade">1×</button></div>'
              : '<div class="nt-gal-pills"><span class="nt-gal-pill' + (item.blocked ? ' is-blocked' : '') + '">' + (item.blocked ? 'Endereço bloqueado por segurança' : 'Áudio indisponível localmente') + '</span></div>') +
            '<div class="nt-gal-card-actions">' +
            jumpBtnHtml(item.messageId, false) +
            (item.url
              ? '<a class="nt-gal-btn" href="' + esc(item.url) + '" download="' + esc(item.name) + '">' + iconSvg('download', 14) + '<span>Baixar</span></a>'
              : '') +
            '</div>' +
            '</article>';
        }
        html += '</div>';
      }

      html += '</section>';
    }
    return html;
  }

  function renderDocumentsTab() {
    const items = sortItems(filterByQuery(state.data.documents, state.query), state.sort);
    if (!items.length) {
      if (state.query.trim()) {
        return renderEmptyHtml(
          'search',
          'Nenhum documento encontrado',
          'Nenhum documento ou cartão de contato corresponde a "' + state.query.trim() + '".',
          true
        );
      }
      return renderEmptyHtml(
        'file',
        'Sem documentos nesta conversa',
        'PDFs, certidões, arquivos anexados e cartões de contato das mensagens carregadas aparecerão aqui.',
        false
      );
    }

    let html = '<div class="nt-gal-list">';
    for (let i = 0; i < items.length; i++) {
      const doc = items[i];
      const meta = [doc.author, doc.size ? formatSize(doc.size) : '', doc.mime || ''].filter(Boolean).join(' · ');
      const isExpanded = state.openPdfKey === doc.key && doc.isPdf && !!doc.url;
      const iconBoxCls = doc.isPdf ? 'nt-gal-icon-box is-pdf' : (doc.isContact ? 'nt-gal-icon-box is-accent' : 'nt-gal-icon-box');
      const iconContent = doc.isContact ? iconSvg('contact', 18) : esc(doc.ext);

      html +=
        '<article class="nt-gal-row-card' + (doc.direction === 'note' ? ' is-note' : '') + '">' +
        '<div class="nt-gal-row-top">' +
        '<span class="' + iconBoxCls + '" aria-hidden="true">' + iconContent + '</span>' +
        '<div class="nt-gal-row-content">' +
        '<div class="nt-gal-row-head">' +
        '<span class="nt-gal-row-title">' + highlightText(doc.name, state.query) + '</span>' +
        '<span class="nt-gal-row-date">' + esc(formatDateTime(doc.at)) + '</span>' +
        '</div>' +
        '<div class="nt-gal-row-sub">' + esc(meta) + '</div>' +
        (doc.caption ? '<p class="nt-gal-snippet">' + highlightText(truncateSnippet(doc.caption, state.query, 180), state.query) + '</p>' : '') +
        (doc.blocked
          ? '<div class="nt-gal-pills"><span class="nt-gal-pill is-blocked">' + iconSvg('shield', 12) + ' Endereço bloqueado por segurança</span></div>'
          : '') +
        '</div>' +
        '</div>' +
        (isExpanded
          ? '<div class="nt-gal-pdf-wrap"><iframe class="nt-gal-pdf-frame" loading="lazy" title="Visualização de ' + esc(doc.name) + '" src="' + esc(doc.url) + '"></iframe></div>'
          : '') +
        '<div class="nt-gal-card-actions">' +
        jumpBtnHtml(doc.messageId, false) +
        (doc.isPdf && doc.url
          ? '<button type="button" class="nt-gal-btn" data-gal-action="togglePdf" data-item-key="' + esc(doc.key) + '" aria-expanded="' + (isExpanded ? 'true' : 'false') + '">' +
            iconSvg('eye', 14) + '<span>' + (isExpanded ? 'Ocultar PDF' : 'Visualizar PDF') + '</span></button>'
          : '') +
        (doc.url
          ? '<a class="nt-gal-btn is-primary" href="' + esc(doc.url) + '" download="' + esc(doc.downloadName) + '">' + iconSvg('download', 14) + '<span>Baixar</span></a>'
          : '') +
        '</div>' +
        '</article>';
    }
    html += '</div>';
    return html;
  }

  function renderLinksTab() {
    const items = sortItems(filterByQuery(state.data.links, state.query), state.sort);
    if (!items.length) {
      if (state.query.trim()) {
        return renderEmptyHtml(
          'search',
          'Nenhum link encontrado',
          'Nenhum link válido nas mensagens carregadas corresponde a "' + state.query.trim() + '".',
          true
        );
      }
      return renderEmptyHtml(
        'link',
        'Sem links nesta conversa',
        'Endereços HTTP/HTTPS compartilhados nas mensagens carregadas aparecerão aqui sem pré-carregamento externo.',
        false
      );
    }

    let html = '<div class="nt-gal-list">';
    for (let i = 0; i < items.length; i++) {
      const lnk = items[i];
      const snippet = truncateSnippet(lnk.snippet, state.query, 180);
      html +=
        '<article class="nt-gal-row-card' + (lnk.direction === 'note' ? ' is-note' : '') + '">' +
        '<div class="nt-gal-row-top">' +
        '<span class="nt-gal-icon-box is-accent" aria-hidden="true">' + iconSvg('link', 18) + '</span>' +
        '<div class="nt-gal-row-content">' +
        '<div class="nt-gal-row-head">' +
        '<span class="nt-gal-row-title">' + highlightText(lnk.host, state.query) + '</span>' +
        '<span class="nt-gal-row-date">' + esc(formatDateTime(lnk.at)) + '</span>' +
        '</div>' +
        '<div class="nt-gal-url-text">' + highlightText(lnk.display, state.query) + '</div>' +
        '<div class="nt-gal-pills">' +
        '<span class="nt-gal-pill">' + esc(lnk.author) + '</span>' +
        (lnk.direction === 'note' ? '<span class="nt-gal-pill is-note">Nota interna</span>' : '') +
        '</div>' +
        (snippet && snippet !== lnk.display
          ? '<p class="nt-gal-snippet">' + highlightText(snippet, state.query) + '</p>'
          : '') +
        '</div>' +
        '</div>' +
        '<div class="nt-gal-card-actions">' +
        jumpBtnHtml(lnk.messageId, false) +
        '<button type="button" class="nt-gal-btn" data-gal-action="copyLink" data-link-href="' + esc(lnk.href) + '">' + iconSvg('copy', 14) + '<span>Copiar link</span></button>' +
        '<a class="nt-gal-btn is-primary" href="' + esc(lnk.href) + '" target="_blank" rel="noopener noreferrer nofollow" referrerpolicy="no-referrer">' + iconSvg('external', 14) + '<span>Abrir link</span></a>' +
        '</div>' +
        '</article>';
    }
    html += '</div>';
    return html;
  }

  function renderSearchTab() {
    let items = filterByQuery(state.data.messages, state.query);
    if (state.notesOnly) {
      items = items.filter(function (m) { return m.direction === 'note'; });
    }
    items = sortItems(items, state.sort);

    if (!items.length) {
      if (state.query.trim()) {
        return renderEmptyHtml(
          'search',
          'Nenhuma mensagem encontrada',
          'Nenhuma mensagem carregada corresponde a "' + state.query.trim() + '".',
          true
        );
      }
      return renderEmptyHtml(
        'search',
        'Sem mensagens carregadas',
        'As mensagens visíveis da conversa selecionada aparecerão aqui para pesquisa rápida.',
        false
      );
    }

    let html = '<div class="nt-gal-list">';
    for (let i = 0; i < items.length; i++) {
      const msg = items[i];
      const textBody = msg.isContact
        ? msg.attachmentSummary
        : truncateSnippet(msg.text || msg.attachmentSummary || '(Sem texto)', state.query, 240);
      html +=
        '<article class="nt-gal-row-card' + (msg.direction === 'note' ? ' is-note' : '') + '">' +
        '<div class="nt-gal-row-head">' +
        '<div class="nt-gal-pills">' +
        '<strong class="nt-gal-row-title">' + highlightText(msg.author, state.query) + '</strong>' +
        '<span class="nt-gal-pill' + (msg.direction === 'note' ? ' is-note' : '') + '">' + esc(msg.dirTag) + '</span>' +
        (msg.imported ? '<span class="nt-gal-pill">WhatsApp</span>' : '') +
        (msg.attachmentSummary && !msg.isContact && msg.text
          ? '<span class="nt-gal-pill">' + iconSvg('file', 12) + ' ' + highlightText(msg.attachmentSummary, state.query) + '</span>'
          : '') +
        '</div>' +
        '<span class="nt-gal-row-date">' + esc(formatDateTime(msg.at)) + '</span>' +
        '</div>' +
        '<p class="nt-gal-snippet">' + highlightText(textBody, state.query) + '</p>' +
        '<div class="nt-gal-card-actions">' +
        jumpBtnHtml(msg.messageId, false) +
        '</div>' +
        '</article>';
    }
    html += '</div>';
    return html;
  }

  function renderSubbarHtml(counts) {
    const sortLabel = state.sort === 'newest' ? 'Mais recentes' : 'Mais antigas';
    const sortBtn =
      '<button type="button" class="nt-gal-sort" data-gal-action="toggleSort" aria-label="Alterar ordenação: ' + sortLabel + '">' +
      iconSvg('sort', 13) + '<span>' + sortLabel + '</span></button>';

    if (state.tab === 'media') {
      const base = filterByQuery(state.data.media, state.query);
      const subCounts = { all: base.length, image: 0, video: 0, audio: 0 };
      for (let i = 0; i < base.length; i++) {
        if (subCounts[base[i].mediaType] != null) subCounts[base[i].mediaType]++;
      }
      let chips = '<div class="nt-gal-chips" role="group" aria-label="Filtrar tipo de mídia">';
      for (let i = 0; i < MEDIA_FILTERS.length; i++) {
        const f = MEDIA_FILTERS[i];
        const active = state.mediaFilter === f.id;
        chips +=
          '<button type="button" class="nt-gal-chip" data-gal-action="mediaFilter" data-filter="' + f.id + '" ' +
          'aria-pressed="' + (active ? 'true' : 'false') + '">' +
          '<span>' + f.label + '</span><span class="nt-gal-num">' + subCounts[f.id] + '</span></button>';
      }
      chips += '</div>';
      return chips + sortBtn;
    }

    if (state.tab === 'search') {
      const hasNotes = state.data.messages.some(function (m) { return m.direction === 'note'; });
      const activeCount = state.notesOnly
        ? filterByQuery(state.data.messages, state.query).filter(function (m) { return m.direction === 'note'; }).length
        : counts.search;
      let left = '<div class="nt-gal-chips">';
      left += '<span class="nt-gal-result-meta nt-gal-num">' + activeCount + (activeCount === 1 ? ' mensagem' : ' mensagens') + '</span>';
      if (hasNotes) {
        left +=
          '<button type="button" class="nt-gal-chip" data-gal-action="toggleNotesOnly" aria-pressed="' + (state.notesOnly ? 'true' : 'false') + '">Somente notas internas</button>';
      }
      left += '</div>';
      return left + sortBtn;
    }

    const total = state.tab === 'documents' ? counts.documents : counts.links;
    const noun = state.tab === 'documents'
      ? (total === 1 ? 'documento' : 'documentos')
      : (total === 1 ? 'link' : 'links');
    return '<span class="nt-gal-result-meta nt-gal-num">' + total + ' ' + noun + '</span>' + sortBtn;
  }

  function renderViewer() {
    if (!rootEl || !state) return;
    const viewer = rootEl.querySelector('#nt-gal-viewer');
    if (!viewer) return;
    clearDomMedia(viewer);

    if (!state.viewerKey) {
      viewer.hidden = true;
      viewer.replaceChildren();
      return;
    }

    const visuals = getVisualMediaList();
    const idx = visuals.findIndex(function (it) { return it.key === state.viewerKey; });
    if (idx === -1) {
      state.viewerKey = null;
      viewer.hidden = true;
      viewer.replaceChildren();
      return;
    }

    const item = visuals[idx];
    const hasMany = visuals.length > 1;
    const stageMedia = item.mediaType === 'video'
      ? '<video controls playsinline preload="metadata" src="' + esc(item.url) + '"></video>'
      : '<img src="' + esc(item.url) + '" alt="' + esc(item.name) + '">';

    const meta = [item.author, formatDateTime(item.at), formatSize(item.size)].filter(Boolean).join(' · ');

    viewer.innerHTML =
      '<div class="nt-gal-viewer-head">' +
      '<button type="button" class="nt-gal-btn" data-gal-action="closeViewer">' + iconSvg('prev', 15) + '<span>Voltar</span></button>' +
      '<div class="nt-gal-viewer-title">' +
      '<strong>' + esc(item.name) + '</strong>' +
      '<small>' + esc(meta) + (hasMany ? ' · <span class="nt-gal-num">' + (idx + 1) + '/' + visuals.length + '</span>' : '') + '</small>' +
      '</div>' +
      '<button type="button" class="nt-gal-close" data-gal-action="closeViewer" aria-label="Fechar pré-visualização">' + iconSvg('x', 18) + '</button>' +
      '</div>' +
      '<div class="nt-gal-viewer-stage">' +
      (hasMany ? '<button type="button" class="nt-gal-viewer-nav is-prev" data-gal-action="viewerPrev" aria-label="Mídia anterior">' + iconSvg('prev', 20) + '</button>' : '') +
      stageMedia +
      (hasMany ? '<button type="button" class="nt-gal-viewer-nav is-next" data-gal-action="viewerNext" aria-label="Próxima mídia">' + iconSvg('next', 20) + '</button>' : '') +
      '</div>' +
      '<div class="nt-gal-viewer-foot">' +
      '<p class="nt-gal-viewer-caption">' + esc(item.caption || 'Sem legenda') + '</p>' +
      '<div class="nt-gal-card-actions">' +
      jumpBtnHtml(item.messageId, false) +
      '<a class="nt-gal-btn is-primary" href="' + esc(item.url) + '" download="' + esc(item.name) + '">' + iconSvg('download', 14) + '<span>Baixar</span></a>' +
      '</div>' +
      '</div>';

    viewer.hidden = false;
  }

  function renderBodyAndTabs() {
    if (!rootEl || !state) return;
    const counts = getFilteredCounts();

    // Update tab states and counts
    const tabBtns = rootEl.querySelectorAll('[role="tab"]');
    for (let i = 0; i < tabBtns.length; i++) {
      const btn = tabBtns[i];
      const id = btn.getAttribute('data-tab');
      const selected = id === state.tab;
      btn.setAttribute('aria-selected', selected ? 'true' : 'false');
      btn.setAttribute('tabindex', selected ? '0' : '-1');
      const badge = btn.querySelector('.nt-gal-tab-count');
      if (badge) badge.textContent = String(counts[id] || 0);
    }

    // Update search clear button visibility
    const clearBtn = rootEl.querySelector('[data-gal-action="clearSearch"]');
    if (clearBtn) clearBtn.hidden = !state.query;

    // Update subbar
    const subbar = rootEl.querySelector('#nt-gal-subbar');
    if (subbar) subbar.innerHTML = renderSubbarHtml(counts);

    // Update body panel
    const body = rootEl.querySelector('#nt-gal-body');
    if (body) {
      clearDomMedia(body);
      body.setAttribute('aria-labelledby', 'nt-gal-tab-' + state.tab);
      if (state.tab === 'media') body.innerHTML = renderMediaTab();
      else if (state.tab === 'documents') body.innerHTML = renderDocumentsTab();
      else if (state.tab === 'links') body.innerHTML = renderLinksTab();
      else body.innerHTML = renderSearchTab();
      body.scrollTop = 0;
    }
  }

  function renderShell() {
    if (!rootEl || !state) return;
    const d = state.data;
    const summaryParts = [
      '<span class="nt-gal-num">' + d.totalMessages + '</span> ' + (d.totalMessages === 1 ? 'mensagem' : 'mensagens'),
      '<span class="nt-gal-num">' + d.media.length + '</span> ' + (d.media.length === 1 ? 'mídia' : 'mídias'),
      '<span class="nt-gal-num">' + d.documents.length + '</span> ' + (d.documents.length === 1 ? 'documento' : 'documentos'),
      '<span class="nt-gal-num">' + d.links.length + '</span> ' + (d.links.length === 1 ? 'link' : 'links')
    ];

    let tabsHtml = '';
    for (let i = 0; i < TABS.length; i++) {
      const t = TABS[i];
      const selected = t.id === state.tab;
      tabsHtml +=
        '<button type="button" id="nt-gal-tab-' + t.id + '" class="nt-gal-tab" role="tab" ' +
        'data-gal-action="tab" data-tab="' + t.id + '" ' +
        'aria-selected="' + (selected ? 'true' : 'false') + '" ' +
        'aria-controls="nt-gal-body" tabindex="' + (selected ? '0' : '-1') + '">' +
        iconSvg(t.icon, 14) +
        '<span class="nt-gal-tab-label">' + t.label + '</span>' +
        '<span class="nt-gal-tab-count">0</span>' +
        '</button>';
    }

    rootEl.innerHTML =
      '<div class="nt-gal-panel" role="dialog" aria-modal="true" aria-labelledby="nt-gal-title">' +
      '<header class="nt-gal-head">' +
      '<div class="nt-gal-head-main">' +
      '<div class="nt-gal-eyebrow"><span class="nt-gal-mark" aria-hidden="true">N</span><span>Notare · Galeria e busca</span></div>' +
      '<h2 id="nt-gal-title" class="nt-gal-title">' + esc(state.title) + '</h2>' +
      '<p class="nt-gal-summary">' + summaryParts.join(' · ') + '</p>' +
      '</div>' +
      '<button type="button" class="nt-gal-close" data-gal-action="close" aria-label="Fechar galeria" title="Fechar (Esc)">' + iconSvg('x', 18) + '</button>' +
      '</header>' +
      '<div class="nt-gal-controls">' +
      '<div class="nt-gal-search-box">' +
      '<span class="nt-gal-search-ico" aria-hidden="true">' + iconSvg('search', 16) + '</span>' +
      '<input type="search" id="nt-gal-search" class="nt-gal-search" value="' + esc(state.query) + '" ' +
      'placeholder="Buscar por texto, arquivo, remetente ou link…" aria-label="Buscar na conversa" autocomplete="off">' +
      '<button type="button" class="nt-gal-search-clear" data-gal-action="clearSearch" aria-label="Limpar busca"' + (state.query ? '' : ' hidden') + '>' + iconSvg('x', 15) + '</button>' +
      '</div>' +
      '<div class="nt-gal-tabs" role="tablist" aria-label="Categorias da galeria">' + tabsHtml + '</div>' +
      '<div id="nt-gal-subbar" class="nt-gal-subbar"></div>' +
      '</div>' +
      '<div id="nt-gal-body" class="nt-gal-body" role="tabpanel" tabindex="0"></div>' +
      '<footer class="nt-gal-foot">' +
      '<span class="nt-gal-foot-note">' + iconSvg('lock', 13) + '<span>Apenas mensagens carregadas desta conversa autorizada.</span></span>' +
      '<span id="nt-gal-toast" class="nt-gal-toast" aria-hidden="true"></span>' +
      '<span id="nt-gal-live" class="nt-gal-sr" role="status" aria-live="polite"></span>' +
      '</footer>' +
      '<section id="nt-gal-viewer" class="nt-gal-viewer" role="region" aria-label="Pré-visualização de mídia" hidden></section>' +
      '</div>';

    renderBodyAndTabs();
  }

  function stepViewer(delta) {
    if (!state || !state.viewerKey) return;
    const visuals = getVisualMediaList();
    if (visuals.length < 2) return;
    const idx = visuals.findIndex(function (it) { return it.key === state.viewerKey; });
    if (idx === -1) return;
    const nextIdx = (idx + delta + visuals.length) % visuals.length;
    state.viewerKey = visuals[nextIdx].key;
    renderViewer();
  }

  function closeViewer(restoreFocus) {
    if (!state || !state.viewerKey) return;
    state.viewerKey = null;
    renderViewer();
    if (restoreFocus) {
      if (viewerReturnFocusEl && viewerReturnFocusEl.isConnected) {
        try { viewerReturnFocusEl.focus(); } catch (_) {}
      } else if (rootEl) {
        const fallback = rootEl.querySelector('#nt-gal-search') || rootEl.querySelector('.nt-gal-close');
        if (fallback) {
          try { fallback.focus(); } catch (_) {}
        }
      }
    }
    viewerReturnFocusEl = null;
  }

  function handleJump(messageId) {
    if (!state || !messageId) return;
    const cb = state.onJump;
    close({ restoreFocus: false });
    if (typeof cb === 'function') {
      try {
        cb(messageId);
      } catch (err) {
        if (global.console && typeof global.console.error === 'function') {
          global.console.error('NotareGallery onJump error:', err);
        }
      }
    }
  }

  function onRootClick(e) {
    if (!state || !rootEl) return;
    if (e.target === rootEl) {
      close();
      return;
    }
    const trigger = e.target.closest('[data-gal-action]');
    if (!trigger) return;
    const action = trigger.getAttribute('data-gal-action');

    switch (action) {
      case 'close':
        close();
        break;
      case 'tab': {
        const nextTab = trigger.getAttribute('data-tab');
        if (nextTab && nextTab !== state.tab) {
          state.tab = nextTab;
          state.openPdfKey = null;
          renderBodyAndTabs();
        }
        break;
      }
      case 'clearSearch': {
        state.query = '';
        const inp = rootEl.querySelector('#nt-gal-search');
        if (inp) {
          inp.value = '';
          inp.focus();
        }
        renderBodyAndTabs();
        announce('Busca limpa');
        break;
      }
      case 'mediaFilter': {
        const f = trigger.getAttribute('data-filter') || 'all';
        if (f !== state.mediaFilter) {
          state.mediaFilter = f;
          renderBodyAndTabs();
        }
        break;
      }
      case 'toggleNotesOnly':
        state.notesOnly = !state.notesOnly;
        renderBodyAndTabs();
        break;
      case 'toggleSort':
        state.sort = state.sort === 'newest' ? 'oldest' : 'newest';
        renderBodyAndTabs();
        break;
      case 'jump':
        handleJump(trigger.getAttribute('data-msg-id') || '');
        break;
      case 'preview': {
        const key = trigger.getAttribute('data-item-key');
        if (key) {
          viewerReturnFocusEl = trigger;
          state.viewerKey = key;
          renderViewer();
          const closeBtn = rootEl.querySelector('#nt-gal-viewer [data-gal-action="closeViewer"]');
          if (closeBtn) closeBtn.focus();
        }
        break;
      }
      case 'closeViewer':
        closeViewer(true);
        break;
      case 'viewerPrev':
        stepViewer(-1);
        break;
      case 'viewerNext':
        stepViewer(1);
        break;
      case 'togglePdf': {
        const key = trigger.getAttribute('data-item-key');
        state.openPdfKey = state.openPdfKey === key ? null : key;
        renderBodyAndTabs();
        break;
      }
      case 'copyLink': {
        const href = trigger.getAttribute('data-link-href') || '';
        if (href) copyLink(href);
        break;
      }
      case 'audioSpeed': {
        const wrap = trigger.closest('.nt-gal-audio-bar');
        const audio = wrap ? wrap.querySelector('audio') : null;
        if (audio) {
          const speeds = [1, 1.5, 2];
          const cur = Number(trigger.getAttribute('data-speed')) || 1;
          const next = speeds[(speeds.indexOf(cur) + 1) % speeds.length];
          audio.playbackRate = next;
          trigger.setAttribute('data-speed', String(next));
          trigger.textContent = next + '×';
        }
        break;
      }
    }
  }

  function onRootInput(e) {
    if (!state || !rootEl) return;
    if (e.target && e.target.id === 'nt-gal-search') {
      state.query = e.target.value;
      state.openPdfKey = null;
      renderBodyAndTabs();
      const counts = getFilteredCounts();
      const activeCount = counts[state.tab] || 0;
      announce(activeCount + (activeCount === 1 ? ' resultado encontrado' : ' resultados encontrados'));
    }
  }

  function onKeydown(e) {
    if (!state || !rootEl) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (state.viewerKey) closeViewer(true);
      else close();
      return;
    }

    // Tablist arrow key navigation (WAI-ARIA Tabs pattern)
    const activeEl = global.document.activeElement;
    if (activeEl && activeEl.getAttribute && activeEl.getAttribute('role') === 'tab' && rootEl.contains(activeEl)) {
      const idx = TABS.findIndex(function (t) { return t.id === activeEl.getAttribute('data-tab'); });
      let nextIdx = -1;
      if (e.key === 'ArrowRight') nextIdx = (idx + 1) % TABS.length;
      else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + TABS.length) % TABS.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = TABS.length - 1;
      if (nextIdx !== -1) {
        e.preventDefault();
        state.tab = TABS[nextIdx].id;
        state.openPdfKey = null;
        renderBodyAndTabs();
        const nextBtn = rootEl.querySelector('#nt-gal-tab-' + state.tab);
        if (nextBtn) nextBtn.focus();
        return;
      }
    }

    // Viewer Left/Right navigation
    if (state.viewerKey && (!activeEl || (activeEl.tagName !== 'INPUT' && activeEl.tagName !== 'TEXTAREA'))) {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepViewer(-1);
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepViewer(1);
        return;
      }
    }

    // Focus trap inside active dialog/viewer
    if (e.key === 'Tab') {
      const scope = state.viewerKey
        ? rootEl.querySelector('#nt-gal-viewer')
        : rootEl.querySelector('.nt-gal-panel');
      const focusables = getFocusable(scope);
      if (!focusables.length) {
        e.preventDefault();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (!scope.contains(activeEl)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && activeEl === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && activeEl === last) {
        e.preventDefault();
        first.focus();
      }
    }
  }

  function ensureRoot() {
    if (rootEl && rootEl.isConnected) return rootEl;
    const existing = global.document.getElementById('notare-gallery-root');
    if (existing) {
      rootEl = existing;
    } else {
      rootEl = global.document.createElement('div');
      rootEl.id = 'notare-gallery-root';
      rootEl.className = 'nt-gal-overlay';
      rootEl.hidden = true;
      rootEl.addEventListener('click', onRootClick);
      rootEl.addEventListener('input', onRootInput);
      global.document.body.appendChild(rootEl);
    }
    return rootEl;
  }

  function chooseInitialTab(data, requestedTab, initialQuery) {
    if (requestedTab) {
      const normalized = TAB_ALIASES[fold(requestedTab).trim()];
      if (normalized) return normalized;
    }
    if (initialQuery && String(initialQuery).trim()) return 'search';
    if (data.media.length > 0) return 'media';
    if (data.documents.length > 0) return 'documents';
    if (data.links.length > 0) return 'links';
    return 'search';
  }

  function open(options) {
    if (!global.document || !global.document.body) return;
    const opts = options && typeof options === 'object' ? options : {};
    const alreadyOpen = !!state;

    if (!alreadyOpen) {
      returnFocusEl = opts.returnFocus && typeof opts.returnFocus.focus === 'function'
        ? opts.returnFocus
        : global.document.activeElement;
    } else {
      clearDomMedia(rootEl);
    }

    const data = classifyMessages(opts.messages);
    const title = typeof opts.title === 'string' && opts.title.trim() ? opts.title.trim() : 'Conversa atual';
    const initialQuery = typeof opts.query === 'string' ? opts.query : '';

    state = {
      title: title,
      onJump: typeof opts.onJump === 'function' ? opts.onJump : null,
      data: data,
      tab: chooseInitialTab(data, opts.initialTab || opts.tab, initialQuery),
      mediaFilter: 'all',
      notesOnly: false,
      sort: 'newest',
      query: initialQuery,
      viewerKey: null,
      openPdfKey: null
    };

    const el = ensureRoot();
    renderShell();
    el.hidden = false;

    if (!bodyLocked) {
      prevBodyOverflow = global.document.body.style.overflow;
      global.document.body.style.overflow = 'hidden';
      bodyLocked = true;
    }

    if (!keydownBound) {
      keydownBound = onKeydown;
      global.document.addEventListener('keydown', keydownBound, true);
    }

    const searchInput = el.querySelector('#nt-gal-search');
    const closeBtn = el.querySelector('.nt-gal-close');
    if (searchInput) {
      searchInput.focus();
      if (state.query) {
        try { searchInput.setSelectionRange(state.query.length, state.query.length); } catch (_) {}
      }
    } else if (closeBtn) {
      closeBtn.focus();
    }
  }

  function close(opts) {
    const restoreFocus = !(opts && opts.restoreFocus === false);
    if (keydownBound) {
      global.document.removeEventListener('keydown', keydownBound, true);
      keydownBound = null;
    }
    if (rootEl) {
      clearDomMedia(rootEl);
      rootEl.replaceChildren();
      rootEl.hidden = true;
    }
    if (bodyLocked && global.document && global.document.body) {
      global.document.body.style.overflow = prevBodyOverflow;
      bodyLocked = false;
      prevBodyOverflow = '';
    }
    const targetFocus = returnFocusEl;
    returnFocusEl = null;
    resetState();

    if (restoreFocus && targetFocus && targetFocus.isConnected && typeof targetFocus.focus === 'function') {
      try { targetFocus.focus(); } catch (_) {}
    }
  }

  function isOpen() {
    return !!state && !!rootEl && !rootEl.hidden;
  }

  global.NotareGallery = Object.freeze({
    open: open,
    close: close,
    isOpen: isOpen,
    // Pure helpers exposed for deterministic unit verification
    _internal: Object.freeze({
      guardMediaUrl: guardMediaUrl,
      guardExternalLink: guardExternalLink,
      extractSafeLinks: extractSafeLinks,
      classifyMessages: classifyMessages
    })
  });
})(typeof window !== 'undefined' ? window : globalThis);

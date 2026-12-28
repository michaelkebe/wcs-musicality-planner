'use strict';

/* ---------- MODALS ---------- */
function closeModal() { document.getElementById('modal-root').innerHTML = ''; }
function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), 2200);
}

let edit = null;
const LEN_PRESETS = [3, 4, 6, 8, 10, 12];
const hitPicker = e => Array.from({ length: e.len }, (_, i) => i + 1)
  .map(c => `<button class="${e.hits.includes(c) ? 'on' : ''}" data-a="e-hit" data-v="${c}">${c}</button>`).join('');
function openPatternEditor(id) {
  const p = id ? state.patterns.find(x => x.id === id) : null;
  edit = p ? JSON.parse(JSON.stringify(p)) : { id: null, name: '', len: 6, hits: [3], color: PALETTE[state.patterns.length % PALETTE.length], note: '' };
  edit.delArm = false;
  renderEditor();
}
function renderEditor() {
  const e = edit;
  document.getElementById('modal-root').innerHTML = `<div class="ov" data-a="ov"><div class="modal">
    <h3>${e.id ? 'Edit pattern' : 'New pattern'}</h3>
    <div class="f"><label>Name</label><input type="text" id="pName" value="${esc(e.name)}" placeholder="e.g. Left Side Pass with Inside Turn"></div>
    <div class="f"><label>Length (counts)</label>
      <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center">
        ${LEN_PRESETS.map(n => `<button class="${e.len === n ? 'on' : ''}" data-a="e-len" data-v="${n}">${n}</button>`).join('')}
        <span class="small muted">or</span><input type="number" id="pLen" min="2" max="64" value="${e.len}" style="width:70px">
      </div></div>
    <div class="f"><label>Potential Hit Points: the counts of the pattern that can hit a 1 in the music</label>
      <div class="hitpick">${hitPicker(e)}</div></div>
    <div class="f"><label>Color</label><div class="colors">${PALETTE.map(c => `<button style="--c:${c}" class="${e.color === c ? 'on' : ''}" data-a="e-col" data-v="${c}"></button>`).join('')}</div></div>
    <div class="f"><label>Note (optional)</label><input type="text" id="pNote" value="${esc(e.note)}" placeholder="e.g. great for phrase changes"></div>
    <div class="mfoot">
      ${e.id ? `<button class="danger" data-a="e-del">${e.delArm ? 'Click again: delete everywhere' : 'Delete'}</button>` : ''}
      <span class="grow"></span>
      <button data-a="m-close">Cancel</button>
      <button class="primary" data-a="e-save">Save</button>
    </div></div></div>`;
  const ln = document.getElementById('pLen');
  ln.onchange = () => { syncEditFields(); refreshEditorLen(); };
  setTimeout(() => { const n = document.getElementById('pName'); if (n && !e.id) n.focus(); }, 0);
}
// Updates the length-dependent controls in place. Re-rendering the whole modal on 'change'
// would replace the button under the pointer (blur/change fires before click), which swallowed
// the first click on Save, a preset or a hit point after typing a custom length.
function refreshEditorLen() {
  document.querySelectorAll('[data-a="e-len"]').forEach(b => b.classList.toggle('on', +b.dataset.v === edit.len));
  const picker = document.querySelector('.hitpick');
  if (picker) picker.innerHTML = hitPicker(edit);
}
function syncEditFields() {
  const n = document.getElementById('pName'), no = document.getElementById('pNote'), ln = document.getElementById('pLen');
  if (n) edit.name = n.value;
  if (no) edit.note = no.value;
  if (ln) {
    edit.len = clampInt(ln.value, 2, 64, 6); // same maximum as normalize()
    edit.hits = edit.hits.filter(h => h <= edit.len);
    if (ln.value !== String(edit.len)) ln.value = edit.len;
  }
}

function downloadFile(name, content, type) {
  try {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    return true;
  } catch (e) { return false; }
}
function exportJSON() { const d = JSON.parse(JSON.stringify(state)); return JSON.stringify(d, null, 2); }
const FILE_APP = 'wcs-musicality-planner';
function slug(s) {
  return String(s || 'item').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'item';
}
function patternBundle(p) { return { app: FILE_APP, kind: 'pattern', version: 4, pattern: p }; }
function patternLibraryBundle() { return { app: FILE_APP, kind: 'patterns', version: 4, patterns: state.patterns }; }
function songBundle(s) { return { app: FILE_APP, kind: 'song', version: 4, song: s }; }
function choreographyBundle(choreo) {
  const used = [...new Set(choreo.items.map(it => it.pid))];
  return { app: FILE_APP, kind: 'choreography', version: 4, choreography: choreo, patterns: used.map(pid => state.patterns.find(p => p.id === pid)).filter(Boolean) };
}
/* Every export uses the same preview modal: download or copy the JSON, whichever works. */
function exportPayload(title, filename, obj, full) {
  const json = JSON.stringify(obj, null, 2);
  ui.exp = { filename, json, full: !!full };
  document.getElementById('modal-root').innerHTML = `<div class="ov" data-a="ov"><div class="modal">
    <h3>${esc(title)}</h3>
    <p class="small muted">Download the file. If the download is blocked in this preview, copy the text below and save it as a <code>.json</code> file.</p>
    <textarea id="expTxt" rows="12" readonly>${esc(json)}</textarea>
    <div class="mfoot"><button data-a="copy-exp">Copy</button><span class="grow"></span><button data-a="m-close">Close</button><button class="primary" data-a="dl-json">Download .json</button></div>
  </div></div>`;
}
function openExport() { exportPayload('Export everything', 'wcs-musicality.json', state, true); }

/* ---------- REPORT A BUG / REQUEST A FEATURE ----------
   Builds a pre-filled GitHub issue URL and opens it in a new tab on explicit click.
   The app itself makes no network request; the draft lives in ui.report for the session. */
function newReportDraft(type) {
  const t = type === 'feature' ? 'feature' : 'bug';
  return { type: t, title: '', description: issueTemplate(t), includeEnv: true, includeContext: false, includeBackup: false, titleError: false, notice: '' };
}
function switchReportType(r, type) {
  const t = type === 'feature' ? 'feature' : 'bug';
  if (!r || r.type === t) return;
  const oldTpl = issueTemplate(r.type);
  // Only swap the template while the description is still untouched.
  if (!r.description.trim() || r.description === oldTpl) r.description = issueTemplate(t);
  r.type = t;
  r.titleError = false;
}
function openReport(type) {
  if (!ui.report) ui.report = newReportDraft(type);
  else { switchReportType(ui.report, type); ui.report.titleError = false; ui.report.notice = ''; }
  renderReport();
}
function syncReportFields() {
  const r = ui.report; if (!r) return;
  const t = document.getElementById('repTitle'); if (!t) return; // report dialog is not open
  r.title = t.value;
  const d = document.getElementById('repDesc'); if (d) r.description = d.value;
  const e = document.getElementById('repEnv'); if (e) r.includeEnv = e.checked;
  const c = document.getElementById('repCtx'); if (c) r.includeContext = c.checked;
  const b = document.getElementById('repBak'); if (b) r.includeBackup = b.checked;
}
function reportEnv() {
  const ua = (typeof navigator !== 'undefined' && navigator.userAgent) || 'unknown';
  const layout = isNarrow() ? 'narrow (phone/tablet)' : 'wide (desktop)';
  const themeStr = theme === 'system' ? `system (currently ${themeIsDark() ? 'dark' : 'light'})` : theme;
  return [
    `- App version: ${APP_VERSION === 'dev' ? 'dev' : 'v' + APP_VERSION}`,
    `- Browser: ${ua}`,
    `- Viewport: ${window.innerWidth}×${window.innerHeight}`,
    `- Layout: ${layout}`,
    `- Theme: ${themeStr}`
  ].join('\n');
}
function reportContext() {
  const s = state.settings, song = curSong(), ch = curChoreo();
  return `- Song: ${song.name}\n- Choreography: ${ch.name}\n- Settings: ${Object.keys(s).map(k => `${k}=${s[k]}`).join(', ')}`;
}
function currentReport() {
  const r = ui.report;
  return buildIssueReport({
    repo: ISSUE_REPO, type: r.type, title: r.title, description: r.description,
    env: reportEnv(), includeEnv: r.includeEnv,
    context: reportContext(), includeContext: r.includeContext,
    backup: r.includeBackup ? exportJSON() : '', includeBackup: r.includeBackup
  });
}
function renderReport() {
  const r = ui.report;
  const heading = r.type === 'feature' ? 'Request a feature' : 'Report a bug';
  const placeholder = r.type === 'feature' ? 'Short summary of the feature' : 'Short summary of the bug';
  const notice = r.notice
    ? `<div class="rep-notice small" role="status">${esc(r.notice)} <a href="${esc(currentReport().fallbackUrl)}" target="_blank" rel="noopener">Open a new issue on GitHub</a></div>`
    : '';
  document.getElementById('modal-root').innerHTML = `<div class="ov" data-a="ov"><div class="modal report-modal">
    <h3>${heading}</h3>
    <div class="f"><label>Type</label>
      <div class="rtypes" role="group" aria-label="Report type">
        <button type="button" class="${r.type === 'bug' ? 'on' : ''}" data-a="rep-type" data-v="bug" aria-pressed="${r.type === 'bug'}">Bug</button>
        <button type="button" class="${r.type === 'feature' ? 'on' : ''}" data-a="rep-type" data-v="feature" aria-pressed="${r.type === 'feature'}">Feature request</button>
      </div></div>
    <div class="f"><label for="repTitle">Title (required)</label>
      <input type="text" id="repTitle" maxlength="256" value="${esc(r.title)}" placeholder="${esc(placeholder)}">
      ${r.titleError ? '<div class="rerr small" id="repTitleErr">Please add a short title</div>' : ''}</div>
    <div class="f"><label for="repDesc">Description</label>
      <textarea id="repDesc" rows="7">${esc(r.description)}</textarea></div>
    <div class="f rep-checks"><label>Include in the report</label>
      <label class="chk"><input type="checkbox" id="repEnv" ${r.includeEnv ? 'checked' : ''}><span>Environment <span class="muted">(app version, browser, viewport, layout, theme)</span></span></label>
      <label class="chk"><input type="checkbox" id="repCtx" ${r.includeContext ? 'checked' : ''}><span>Current song &amp; choreography names and settings</span></label>
      <label class="chk"><input type="checkbox" id="repBak" ${r.includeBackup ? 'checked' : ''}><span>Full data backup <span class="muted">(all songs, patterns and choreographies)</span></span></label>
      <div class="small muted" style="margin:4px 0 0 20px">The backup contains your work — leave it out if you'd rather not share it. Nothing is sent until you press Submit on GitHub.</div>
    </div>
    <p class="small muted" style="margin:8px 0 0">Opens a pre-filled issue on GitHub in a new tab; you can edit it there before submitting.</p>
    ${notice}
    <div class="mfoot">
      <button type="button" data-a="rep-copy">Copy report</button>
      <span class="grow"></span>
      <button type="button" data-a="m-close">Cancel</button>
      <button type="button" class="primary" data-a="rep-open">Open GitHub issue</button>
    </div></div></div>`;
  if (r.titleError) setTimeout(() => { const t = document.getElementById('repTitle'); if (t) t.focus(); }, 0);
}
function copyToClipboard(text) {
  return new Promise(resolve => {
    const fallback = () => {
      try {
        const ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.top = '-1000px'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, ta.value.length);
        const ok = !!(document.execCommand && document.execCommand('copy'));
        ta.remove(); resolve(ok);
      } catch (e) { resolve(false); }
    };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => resolve(true), fallback);
      } else fallback();
    } catch (e) { fallback(); }
  });
}

function openImport() {
  document.getElementById('modal-root').innerHTML = `<div class="ov" data-a="ov"><div class="modal">
    <h3>Import</h3>
    <p class="small muted">Works with an everything file, a pattern library, a single pattern, a song structure or a choreography. A choreography file brings the patterns it uses.</p>
    <div class="f"><label>From file (.json)</label><input type="file" id="impFile" accept=".json,application/json"></div>
    <div class="f"><label>…or paste JSON</label><textarea id="impTxt" rows="9" placeholder='{"app": "...", "kind": "pattern", ...}'></textarea></div>
    <div class="f"><label>Mode for an everything file</label>
      <label class="chk"><input type="radio" name="impMode" value="replace" checked> Replace everything</label>
      <label class="chk"><input type="radio" name="impMode" value="merge"> Merge (add patterns, songs and choreographies, keep the current ones)</label></div>
    <div class="mfoot"><span class="grow"></span><button data-a="m-close">Cancel</button><button class="primary" data-a="do-import">Import</button></div>
  </div></div>`;
  document.getElementById('impFile').onchange = ev => {
    const f = ev.target.files[0]; if (!f) return;
    const r = new FileReader(); r.onload = () => { document.getElementById('impTxt').value = r.result; }; r.readAsText(f);
  };
}
// Wrap a single item in a state-shaped shell so the same normalize() validates it.
function normalizeOne(kind, d) {
  const base = { version: 4, settings: {}, patterns: [], choreographies: [], songs: [] };
  if (kind === 'pattern') base.patterns = [d.pattern];
  if (kind === 'patterns') base.patterns = Array.isArray(d.patterns) ? d.patterns : [];
  if (kind === 'choreography') { base.patterns = Array.isArray(d.patterns) ? d.patterns : []; base.choreographies = [d.choreography || d.sequence]; }
  if (kind === 'song') base.songs = [d.song];
  return normalize(base);
}
/* Adds the imported item(s) to the live state. Items are matched by ID: an imported pattern
   updates the one with the same ID, while a choreography or song with a known ID gets a fresh one. */
function importPayload(d, mode) {
  const kind = importKind(d);
  if (!kind) { toast('This file is not a planner export'); return null; }
  if (kind !== 'all') {
    const ok = kind === 'patterns' ? d.patterns : { pattern: d.pattern, song: d.song, choreography: d.choreography || d.sequence }[kind];
    if (!ok || (kind !== 'patterns' && (typeof ok !== 'object' || Array.isArray(ok)))) { toast(`No ${kind} in that file`); return null; }
    const nd = normalizeOne(kind, d);
    if (kind === 'pattern' || kind === 'patterns') {
      if (!nd.patterns.length) { toast('No patterns in that file'); return null; }
      let added = 0, updated = 0;
      nd.patterns.forEach(p => {
        const i = state.patterns.findIndex(x => x.id === p.id);
        if (i >= 0) { state.patterns[i] = p; updated++; } else { state.patterns.push(p); added++; }
      });
      ui.tab = 'patterns';
      if (kind === 'pattern') return (updated ? 'Updated pattern ' : 'Imported pattern ') + `"${nd.patterns[0].name}"`;
      return `Imported pattern library: ${added} new, ${updated} updated`;
    }
    if (kind === 'choreography') {
      if (!nd.choreographies.length) { toast('No choreography in that file'); return null; }
      let added = 0;
      nd.patterns.forEach(p => { if (!state.patterns.some(x => x.id === p.id)) { state.patterns.push(p); added++; } });
      const choreo = nd.choreographies[0];
      if (state.choreographies.some(c => c.id === choreo.id)) choreo.id = uid();
      state.choreographies.push(choreo); state.currentChoreo = choreo.id; ui.sel = null;
      if (isNarrow()) ui.tab = 'timeline';
      return `Imported choreography "${choreo.name}"` + (added ? ` (+${added} pattern${added === 1 ? '' : 's'})` : '');
    }
    if (!nd.songs.length) { toast('No song structure in that file'); return null; }
    const song = nd.songs[0];
    if (state.songs.some(s => s.id === song.id)) song.id = uid();
    state.songs.push(song); state.currentSong = song.id; ui.tab = 'song';
    return `Imported song structure "${song.name}"`;
  }
  const nd = normalize(d);
  if (mode === 'merge') {
    const pids = new Set(state.patterns.map(p => p.id));
    nd.patterns.forEach(p => { if (!pids.has(p.id)) state.patterns.push(p); });
    const choreoIds = new Set(state.choreographies.map(c => c.id));
    nd.choreographies.forEach(c => { if (choreoIds.has(c.id)) c.id = uid(); state.choreographies.push(c); });
    const songIds = new Set(state.songs.map(s => s.id));
    nd.songs.forEach(s => { if (songIds.has(s.id)) s.id = uid(); state.songs.push(s); });
    return 'Merged import';
  }
  state = nd;
  ui.sel = null;
  return 'Imported';
}
function doImport() {
  const txt = document.getElementById('impTxt').value.trim();
  const mode = (document.querySelector('input[name=impMode]:checked') || {}).value;
  let d; try { d = JSON.parse(txt); } catch (e) { toast('Invalid JSON'); return; }
  if (!importKind(d)) { toast('This file is not a planner export'); return; }
  stopAllPlayback();
  const msg = importPayload(d, mode);
  if (!msg) { render(); return; }
  ui.videoDraft = null; ui.videoErr = ''; ui.videoRemoveArm = false;
  ui.songRenaming = false; ui.choreoRenaming = false;
  closeModal(); ui.sel = null; changed(); toast(msg);
}

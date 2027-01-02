// HUD, Menüler, Kedi Seçimi, Pati Albümü, Minimap, Dünya İçi Etiketler & Mobil Kontroller
import * as THREE from '../vendor/three/build/three.module.min.js';
import { PLAYER_CATS, NPC_CATS, ZONES, YUVA, STORAGE } from './config.js';
import { WORLD_SIZE } from './world.js';
import { isMobileDevice } from './engine/rendererBackend.js';

const $ = (id) => document.getElementById(id);

export class UI {
  constructor(handlers) {
    this.h = handlers;
    this.selIdx = 0;
    this.mode = 'story';
    this.currentZone = '';
    this.zoneTimer = 0;
    this.unlockTimer = null;
    this.unlockHideTimer = null;
    this.vibrationEnabled = true;
    this._proj = new THREE.Vector3();
    this._labelEls = new Map();
    this._lblTick = 0;
    this._lastQuestHtml = '';
    this._lastCpHtml = '';
    this._lastEvHtml = '';
    this._lastBuffHtml = '';
    this.mmCanvas = $('minimap');
    this.mmCtx = this.mmCanvas.getContext('2d');
    this._bindEvents();
    this._bindTouch();
    // İlk kedi portresini önyükle (Kedi Seçimi açıldığında anında hazır olsun!)
    if (PLAYER_CATS[0] && PLAYER_CATS[0].photo) {
      const pre = new Image();
      pre.src = PLAYER_CATS[0].photo;
    }
  }

  setLoading(step, progress) {
    $('loading-step').textContent = step;
    $('loading-fill').style.width = `${Math.round(progress * 100)}%`;
  }

  showScreen(name) {
    const screens = ['screen-loading', 'screen-menu', 'screen-select', 'screen-pause', 'screen-settings', 'screen-howto', 'screen-album', 'screen-summary'];
    screens.forEach((s) => { $(s).hidden = (s !== name); });
    $('hud').hidden = name !== 'play';
    $('photo-ui').hidden = name !== 'photo';
    $('world-labels').style.display = name === 'play' ? 'block' : 'none';
  }

  openModal(id) { $(id).hidden = false; }
  closeModal(id) { $(id).hidden = true; }

  updateMenuMeta(save, kindness) {
    $('menu-kindness').textContent = kindness.toLocaleString('tr-TR');
    $('menu-best').textContent = (save.bestScore || 0).toLocaleString('tr-TR');
    const unlocked = (save.album || []).length;
    $('album-count-menu').textContent = `${unlocked}/${NPC_CATS.length}`;
    $('album-count').textContent = `${unlocked}/${NPC_CATS.length}`;
  }

  renderSelect(idx = this.selIdx) {
    this.selIdx = (idx + PLAYER_CATS.length) % PLAYER_CATS.length;
    const c = PLAYER_CATS[this.selIdx];
    $('sel-photo').src = c.photo;
    $('sel-photo').alt = c.name;
    $('sel-name').textContent = c.name;
    $('sel-breed').textContent = c.breed;
    $('sel-loc').innerHTML = `<i class="fa-solid fa-location-dot"></i> ${c.loc}`;
    $('sel-perk').textContent = c.perk;

    const bars = [
      ['Hız', Math.round((c.stats.speed / 1.2) * 100), '#ff8c42'],
      ['Zıplama', Math.round((c.stats.jump / 1.22) * 100), '#38bdf8'],
      ['Heybe', Math.round((c.stats.bag / 18) * 100), '#fbbf24'],
      ['Mıknatıs', Math.round((c.stats.magnet / 1.95) * 100), '#34d399']
    ];
    $('sel-stats').innerHTML = bars.map(([label, pct, col]) => `
      <div class="stat-row">
        <span>${label}</span>
        <div class="stat-bar"><i style="width:${Math.min(100, pct)}%;background:${col}"></i></div>
      </div>`).join('');

    this.h.onSelectCat(this.selIdx);
  }

  renderAlbum(unlockedIds = []) {
    const set = new Set(unlockedIds);
    $('album-count').textContent = `${set.size}/${NPC_CATS.length}`;
    $('album-count-menu').textContent = `${set.size}/${NPC_CATS.length}`;
    $('album-grid').innerHTML = NPC_CATS.map((c) => {
      const open = set.has(c.id);
      return `
        <article class="album-card ${open ? 'open' : 'locked'}">
          <div class="album-img-wrap">
            <img src="${c.photo}" alt="${open ? c.name : 'Bilinmeyen kedi'}" loading="lazy">
            ${open ? '<span class="album-check"><i class="fa-solid fa-check"></i></span>' : '<span class="album-lock"><i class="fa-solid fa-lock"></i></span>'}
          </div>
          <div class="album-info">
            <strong>${open ? c.name : '???'}</strong>
            <small><i class="fa-solid fa-location-dot"></i> ${c.loc}</small>
            <p>${open ? c.note : 'Bu kampüs patisini bul ve besle!'}</p>
          </div>
        </article>`;
    }).join('');
  }

  showUnlock(cat) {
    $('unlock-img').src = cat.photo;
    $('unlock-name').textContent = cat.name;
    $('unlock-loc').textContent = cat.loc;
    const el = $('unlock-pop');
    el.hidden = false;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    clearTimeout(this.unlockTimer);
    clearTimeout(this.unlockHideTimer);
    this.unlockTimer = setTimeout(() => {
      el.classList.remove('show');
      this.unlockHideTimer = setTimeout(() => { el.hidden = true; }, 350);
    }, 4200);
  }

  toast(msg, kind = 'info') {
    const el = document.createElement('div');
    el.className = `toast toast-${kind}`;
    const icon = kind === 'gold' ? 'fa-star' : kind === 'warn' ? 'fa-triangle-exclamation' : kind === 'good' ? 'fa-heart' : 'fa-paw';
    el.innerHTML = `<i class="fa-solid ${icon}"></i> <span>${msg}</span>`;
    $('toasts').appendChild(el);
    requestAnimationFrame(() => el.classList.add('show'));
    setTimeout(() => {
      el.classList.remove('show');
      setTimeout(() => el.remove(), 350);
    }, 3200);
  }

  // 3B dünya noktasından yükselen puan/etki balonu (+20, +250 ♥, ZOOMIES!)
  popScore(x, y, z, text, kind = 'gold', camera) {
    if (!camera) return;
    this._proj.set(x, y, z).project(camera);
    if (this._proj.z > 1) return;
    const sx = (this._proj.x * 0.5 + 0.5) * window.innerWidth;
    const sy = (-this._proj.y * 0.5 + 0.5) * window.innerHeight;
    const el = document.createElement('div');
    el.className = `score-pop pop-${kind}`;
    el.textContent = text;
    el.style.left = `${sx.toFixed(0)}px`;
    el.style.top = `${sy.toFixed(0)}px`;
    $('world-labels').appendChild(el);
    setTimeout(() => el.remove(), 1100);
  }

  updateHUD(state, player, entities, hour, progress, mode, questSystem = null, bus = null, extra = null) {
    // Saat
    const hh = Math.floor(hour) % 24;
    const mm = Math.floor((hour - Math.floor(hour)) * 60);
    $('hud-clock').textContent = mode === 'free'
      ? `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} • Serbest`
      : `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    $('hud-clock-icon').className = hour >= 19.2 ? 'fa-solid fa-moon' : hour >= 17.6 ? 'fa-solid fa-cloud-sun' : 'fa-solid fa-sun';
    $('hud-clock-fill').style.width = `${Math.round(progress * 100)}%`;

    // Skor & kombo + kombo geri sayım çubuğu
    $('hud-score').textContent = state.score.toLocaleString('tr-TR');
    const cp = $('hud-combo');
    const cBar = $('combo-bar');
    if (state.combo > 1) {
      cp.hidden = false;
      cp.textContent = `x${state.combo}`;
      cp.classList.toggle('fever', state.combo >= 5);
      if (cBar) {
        cBar.hidden = false;
        const cf = $('combo-fill');
        if (cf) cf.style.width = `${Math.max(0, Math.min(100, (state.comboTimer / 3.6) * 100))}%`;
      }
    } else {
      cp.hidden = true;
      cp.classList.remove('fever');
      if (cBar) cBar.hidden = true;
    }

    // Heybe & Albüm
    $('hud-kibble').textContent = state.kibble;
    $('hud-kibble-max').textContent = player.getBagMax();
    $('hud-bag').classList.toggle('full', state.kibble >= player.getBagMax());
    $('hud-album').textContent = `${state.albumCount}/${NPC_CATS.length}`;

    // Zoomies çubuğu
    const zb = $('zoomies-bar');
    if (player.zoomiesTimer > 0) {
      zb.hidden = false;
      $('zoomies-fill').style.width = `${Math.min(100, (player.zoomiesTimer / 12) * 100)}%`;
    } else {
      zb.hidden = true;
    }

    // Dayanıklılık (Stamina) & Sinsi Mod göstergeleri
    const sb = $('stamina-bar');
    if (sb) {
      const showS = player.stamina < 99 && player.zoomiesTimer <= 0;
      sb.hidden = !showS;
      sb.classList.toggle('low', player.exhausted || player.stamina < 25);
      $('stamina-fill').style.width = `${Math.max(0, Math.min(100, player.stamina))}%`;
    }
    const sp = $('stealth-pill');
    if (sp) sp.hidden = !player.isStealth;

    // Çömelme süper sıçrama şarj çubuğu
    const cb = $('charge-bar');
    if (cb) {
      const ch = player.crouchCharge || 0;
      cb.hidden = ch <= 0.05;
      cb.classList.toggle('ready', ch >= 0.45);
      const cf = $('charge-fill');
      if (cf) cf.style.width = `${Math.round(ch * 100)}%`;
    }

    // Hava / Radyo / Kamera / İçgüdü / Yaramazlık Yıldızları (GTA 6 HUD)
    if (extra) {
      if (extra.weather && $('hud-weather-lbl')) {
        $('hud-weather-lbl').textContent = extra.weather.label;
        $('hud-weather-icon').className = `fa-solid ${extra.weather.icon}`;
      }
      if (extra.radio && $('hud-radio-lbl')) {
        $('hud-radio-lbl').textContent = extra.radio.short;
      }
      if (extra.camLabel && $('hud-cam-lbl')) {
        $('hud-cam-lbl').textContent = extra.camLabel;
      }
      const sBtn = $('btn-sense');
      if (sBtn) {
        sBtn.classList.toggle('active', !!extra.senseActive);
        sBtn.classList.toggle('cooling', !extra.senseActive && (extra.senseCooldown || 0) > 0);
        const sLbl = $('hud-sense-lbl');
        if (sLbl) {
          sLbl.textContent = extra.senseActive ? 'Aktif' : (extra.senseCooldown > 0 ? `${Math.ceil(extra.senseCooldown)}s` : 'İçgüdü');
        }
      }
      const cpPill = $('compass-pill');
      if (cpPill) {
        if (player && player.compassTimer > 0 && player.compassTarget) {
          const tgt = player.compassTarget;
          const dx = tgt.x - player.pos.x;
          const dz = tgt.z - player.pos.z;
          const dist = Math.round(Math.hypot(dx, dz));
          const worldAng = Math.atan2(dx, dz);
          const camFwd = player.camYaw + Math.PI;
          const rel = ((camFwd - worldAng) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
          const arrows = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
          const aIdx = ((Math.round(rel / (Math.PI / 4)) % 8) + 8) % 8;
          const label = tgt.name || (tgt.kind === 'kitten' ? 'Kayıp Yavru' : 'Aç Kedi');
          cpPill.hidden = false;
          cpPill.classList.toggle('kitten', tgt.kind === 'kitten');
          const cpHtml = `<span class="cp-arrow">${arrows[aIdx]}</span> ${label} • <strong>${dist}m</strong>`;
          if (this._lastCpHtml !== cpHtml) { cpPill.innerHTML = cpHtml; this._lastCpHtml = cpHtml; }
        } else {
          cpPill.hidden = true;
        }
      }
      const evPill = $('event-pill');
      if (evPill) {
        if (extra.eventState && extra.eventState.active) {
          evPill.hidden = false;
          const evHtml = `<i class="fa-solid fa-flag-checkered"></i> ${extra.eventState.label} • ${extra.eventState.time}s`;
          if (this._lastEvHtml !== evHtml) { evPill.innerHTML = evHtml; this._lastEvHtml = evHtml; }
        } else {
          evPill.hidden = true;
        }
      }
      const bPill = $('buff-pill');
      if (bPill) {
        if (extra.buffText) {
          bPill.hidden = false;
          const bHtml = `<i class="fa-solid fa-bolt"></i> ${extra.buffText}`;
          if (this._lastBuffHtml !== bHtml) { bPill.innerHTML = bHtml; this._lastBuffHtml = bHtml; }
        } else {
          bPill.hidden = true;
        }
      }
      const fPill = $('flow-pill');
      if (fPill && extra.flowState) {
        const fs = extra.flowState;
        if (fs.level > 0) {
          fPill.hidden = false;
          fPill.classList.toggle('max', fs.level >= 5);
          const fLbl = $('flow-lbl');
          if (fLbl && this._lastFlowLbl !== fs.label) {
            fLbl.textContent = fs.label;
            this._lastFlowLbl = fs.label;
          }
          const fFill = $('flow-fill');
          if (fFill) fFill.style.width = `${Math.round(fs.pct)}%`;
        } else {
          fPill.hidden = true;
          fPill.classList.remove('max');
        }
      }
      if (extra.rankInfo) {
        const rb = $('rank-badge');
        const rf = $('rank-fill');
        if (rb) rb.textContent = `Lv.${extra.rankInfo.lv} • ${extra.rankInfo.title}`;
        if (rf) rf.style.width = `${Math.round(extra.rankInfo.pct)}%`;
      }
      const ms = $('mischief-stars');
      if (ms && extra.mischief) {
        const st = extra.mischief.stars || 0;
        ms.hidden = st === 0;
        ms.classList.toggle('cooling', !!extra.mischief.cooling);
        ms.querySelectorAll('i').forEach((ic, idx) => ic.classList.toggle('lit', idx < st));
      }
    }

    // Etkileşim ipucu
    const prompt = entities.getPrompt(player.pos, state.kibble);
    const pr = $('interact-prompt');
    const tb = $('tbtn-interact');
    const tbLbl = $('tbtn-interact-lbl');
    if (prompt) {
      pr.hidden = false;
      pr.classList.toggle('disabled', !prompt.canDo);
      $('interact-text').textContent = prompt.text;
      tb.hidden = false;
      tb.classList.toggle('disabled', !prompt.canDo);
      if (tbLbl) tbLbl.textContent = prompt.action === 'feed' ? (prompt.canDo ? 'Besle!' : 'Mama Lazım') : prompt.action === 'yuvaBowl' ? 'Dinlen' : prompt.action === 'fountain' ? 'Su İç' : prompt.action === 'simit' ? 'Simit Al' : prompt.action === 'scratch' ? 'Tırmala' : prompt.action === 'hideBox' ? 'Saklan' : prompt.action === 'exitBox' ? 'Çık' : prompt.action === 'dispenser' ? '+5 Mama' : prompt.action === 'pickup' ? 'Taşı' : prompt.action === 'deliver' ? 'Teslim Et' : 'Okşa ♥';
    } else {
      pr.hidden = true;
      tb.hidden = true;
    }
    const tc = $('tbtn-crouch');
    if (tc) tc.classList.toggle('active', !!player.isStealth);

    // Görevler (ana 3 + aktif bonus başarım)
    const quests = questSystem
      ? questSystem.getList(entities)
      : [
          { done: entities.npcs.filter((n) => n.state !== 'hungry').length >= 5, text: `Aç kedileri doyur (${entities.npcs.filter((n) => n.state !== 'hungry').length}/${NPC_CATS.length})` },
          { done: entities.kittens.filter((k) => k.state === 'rescued').length >= 3, text: `Kayıp yavruları kurtar (${entities.kittens.filter((k) => k.state === 'rescued').length}/3)` },
          { done: entities.fishes.filter((f) => !f.active).length >= entities.fishes.length, text: `Altın balıkları bul (${entities.fishes.filter((f) => !f.active).length}/${entities.fishes.length})` }
        ];
    const doneMain = quests.slice(0, 3).filter((q) => q.done).length;
    if ($('quest-summary-lbl')) $('quest-summary-lbl').textContent = `Görevler ${doneMain}/3`;
    const qHtml = quests.map((q) => `
      <li class="${q.done ? 'done' : ''} ${q.bonus ? 'bonus' : ''}">
        <i class="fa-solid ${q.done ? 'fa-circle-check' : q.bonus ? 'fa-star' : 'fa-circle-dot'}"></i>
        <span>${q.text}</span>
      </li>`).join('');
    if (this._lastQuestHtml !== qHtml) {
      $('quest-list').innerHTML = qHtml;
      this._lastQuestHtml = qHtml;
    }

    // Bölge şeridi
    let bestZ = null, bestD = Infinity;
    for (const z of ZONES) {
      const d = Math.hypot(player.pos.x - z.x, player.pos.z - z.z);
      if (d < z.r && d < bestD) { bestD = d; bestZ = z; }
    }
    if (bestZ && bestZ.id !== this.currentZone) {
      this.currentZone = bestZ.id;
      if (bus) bus.emit('player:zone', bestZ.id);
      $('zone-name').textContent = bestZ.name;
      const zbEl = $('zone-banner');
      zbEl.classList.add('show');
      clearTimeout(this.zoneTimer);
      this.zoneTimer = setTimeout(() => zbEl.classList.remove('show'), 2800);
    }
  }

  setDogWarning(on) {
    const w = $('hud-warning');
    if (on) {
      w.hidden = false;
      w.innerHTML = `<i class="fa-solid fa-dog"></i> Haydut peşinde! Koş ya da yüksek bir yere zıpla!`;
    } else {
      w.hidden = true;
    }
  }

  // ---------- Dünya içi etiketler (kedi isimleri, açlık durumu & öğrenci konuşma balonları) ----------
  updateWorldLabels(camera, player, entities, living = null) {
    const isMob = isMobileDevice();
    if (isMob) {
      this._lblTick = (this._lblTick + 1) % 2;
      if (this._lblTick !== 0) return;
    }
    const maxDist = isMob ? 16 : 22;
    const container = $('world-labels');
    const W = window.innerWidth, H = window.innerHeight;
    const activeKeys = new Set();

    const showTag = (key, x, y, z, html, cls) => {
      const dist = Math.hypot(x - player.pos.x, z - player.pos.z);
      if (dist > maxDist) return;
      this._proj.set(x, y, z).project(camera);
      if (this._proj.z > 1) return;
      const sx = (this._proj.x * 0.5 + 0.5) * W;
      const sy = (-this._proj.y * 0.5 + 0.5) * H;
      if (sx < -40 || sx > W + 40 || sy < -40 || sy > H + 40) return;
      if (W <= 680) {
        if (sx < 24 || sx > W - 24 || sy < 118 || sy > H - 155) return;
        if (sx < 248 && sy < 168) return;
        if (sx > W - 106 && sy < 172) return;
      } else {
        if ((sx < 310 && sy < 138) || (sx > W - 210 && sy < 210) || (sx > W * 0.25 && sx < W * 0.75 && sy < 95)) return;
      }
      const clampX = W <= 680 ? Math.max(58, Math.min(W - 58, sx)) : sx;

      activeKeys.add(key);
      let el = this._labelEls.get(key);
      if (!el) {
        el = document.createElement('div');
        container.appendChild(el);
        this._labelEls.set(key, el);
      }
      el.className = `wlabel ${cls}`;
      if (el._lastHtml !== html) { el.innerHTML = html; el._lastHtml = html; }
      el.style.transform = `translate3d(${clampX.toFixed(0)}px, ${sy.toFixed(0)}px, 0) translate(-50%, -100%)`;
      el.style.opacity = Math.max(0, Math.min(1, (maxDist - dist) / 6)).toFixed(2);
    };

    for (const n of entities.npcs) {
      const icon = n.state === 'hungry'
        ? '<i class="fa-solid fa-bowl-food wl-hungry"></i>'
        : '<i class="fa-solid fa-heart wl-fed"></i>';
      showTag('n_' + n.data.id, n.x, n.y + 1.05, n.z, `${icon} ${n.data.name}`, n.state === 'hungry' ? 'hungry' : 'fed');
    }
    for (const k of entities.kittens) {
      if (k.state === 'lost') {
        showTag('k_' + k.data.id, k.x, k.y + 0.85, k.z, `<i class="fa-solid fa-exclamation wl-kit"></i> ${k.data.name}`, 'kitten');
      }
    }
    if (entities.dog) {
      const d = entities.dog;
      const pct = Math.min(100, Math.round((d.awareness || 0) * 100));
      let dogLbl = '<i class="fa-solid fa-dog"></i> Haydut';
      let dogCls = 'dog';
      if (d.state === 'chase') {
        dogLbl = '<i class="fa-solid fa-exclamation"></i> Haydut!';
        dogCls = 'danger';
      } else if (d.state === 'curious' || d.state === 'investigate') {
        dogLbl = `<i class="fa-solid fa-question"></i> ${pct > 0 ? pct + '%' : 'Haydut?'}`;
        dogCls = 'aware';
      } else if (d.state === 'tired') {
        dogLbl = '<i class="fa-solid fa-dog"></i> Haydut (yoruldu)';
      }
      showTag('dog', d.x, 1.55, d.z, dogLbl, dogCls);
    }
    showTag('yuva', YUVA.x, 2.75, YUVA.z - 3.2, `<i class="fa-solid fa-hand-holding-heart"></i> BUHAY Yuvası`, 'yuva');

    if (living) {
      for (const b of living.getSpeechBubbles()) {
        showTag('sb_' + b.id, b.x, b.y, b.z, `<i class="fa-solid fa-comment-dots"></i> ${b.text}`, 'student');
      }
    }

    for (const [k, el] of this._labelEls) {
      if (!activeKeys.has(k)) { el.remove(); this._labelEls.delete(k); }
    }
  }

  // ---------- Canlı Minimap ----------
  renderMinimap(world, player, entities, living = null, events = null) {
    const ctx = this.mmCtx;
    const S = this.mmCanvas.width;
    const toM = (v) => ((v + WORLD_SIZE / 2) / WORLD_SIZE) * S;
    const sc = S / WORLD_SIZE;

    ctx.clearRect(0, 0, S, S);
    // Zemin
    ctx.fillStyle = '#2d4d2c';
    ctx.fillRect(0, 0, S, S);
    // Boğaz suyu (sağ kenar)
    ctx.fillStyle = '#154d75';
    ctx.fillRect(toM(91), 0, S - toM(91), S);

    // Yollar
    ctx.strokeStyle = 'rgba(215, 200, 175, 0.65)';
    ctx.lineWidth = 4.6 * sc;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const p of world.minimap.paths) {
      ctx.beginPath();
      p.forEach(([x, z], i) => (i ? ctx.lineTo(toM(x), toM(z)) : ctx.moveTo(toM(x), toM(z))));
      ctx.stroke();
    }
    // Meydan
    for (const c of world.minimap.circles) {
      ctx.fillStyle = c.c;
      ctx.beginPath(); ctx.arc(toM(c.x), toM(c.z), c.r * sc, 0, Math.PI * 2); ctx.fill();
    }
    // Binalar
    for (const r of world.minimap.rects) {
      ctx.fillStyle = r.c;
      ctx.fillRect(toM(r.x - r.w / 2), toM(r.z - r.d / 2), r.w * sc, r.d * sc);
    }

    // BUHAY Yuva
    ctx.fillStyle = '#ff8c42';
    ctx.beginPath(); ctx.arc(toM(YUVA.x), toM(YUVA.z - 3.2), 4.5, 0, Math.PI * 2); ctx.fill();

    // Altın Balıklar
    for (const f of entities.fishes) {
      if (!f.active) continue;
      ctx.fillStyle = '#ffe066';
      ctx.beginPath(); ctx.arc(toM(f.x), toM(f.z), 3, 0, Math.PI * 2); ctx.fill();
    }

    // NPC Kediler
    for (const n of entities.npcs) {
      ctx.fillStyle = n.state === 'hungry' ? '#ff9d3b' : '#34d399';
      ctx.beginPath(); ctx.arc(toM(n.x), toM(n.z), 3.3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0b1020'; ctx.lineWidth = 1; ctx.stroke();
    }

    // Kayıp Yavrular (yanıp sönen pembe)
    const pulse = 3.5 + Math.sin(performance.now() * 0.008) * 1.3;
    for (const k of entities.kittens) {
      if (k.state === 'rescued') continue;
      ctx.fillStyle = '#ff5ca8';
      ctx.beginPath(); ctx.arc(toM(k.x), toM(k.z), pulse, 0, Math.PI * 2); ctx.fill();
    }

    // Haydut
    if (entities.dog) {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.arc(toM(entities.dog.x), toM(entities.dog.z), 4, 0, Math.PI * 2); ctx.fill();
    }

    // Yaşayan öğrenciler ve hareketli kampüs trafiği
    if (living) {
      ctx.fillStyle = '#38bdf8';
      for (const st of living.students) {
        ctx.beginPath(); ctx.arc(toM(st.x), toM(st.z), 2.1, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#e2e8f0';
      for (const v of living.vehicles) {
        ctx.fillRect(toM(v.x) - 2.6, toM(v.z) - 2.6, 5.2, 5.2);
      }
    }

    // Aktif mini-olay / parkur başlangıç kapısı hedefi
    if (events && events.getMinimapTarget) {
      const mt = events.getMinimapTarget();
      if (mt) {
        ctx.strokeStyle = mt.color;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(toM(mt.x), toM(mt.z), 4.8 + Math.sin(performance.now() * 0.008) * 1.4, 0, Math.PI * 2); ctx.stroke();
      }
    }

    // Oyuncu yön oku & görüş konisi
    const px = toM(player.pos.x), pz = toM(player.pos.z);
    ctx.save();
    ctx.translate(px, pz);
    // Kamera bakış konisi
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    const camAng = Math.atan2(-Math.cos(player.camYaw), -Math.sin(player.camYaw));
    ctx.arc(0, 0, 22, camAng - 0.55, camAng + 0.55);
    ctx.closePath(); ctx.fill();

    // Kedi oku
    ctx.rotate(-player.yaw + Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -6.5); ctx.lineTo(4.5, 5); ctx.lineTo(0, 2.5); ctx.lineTo(-4.5, 5);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  showSummary({ score, best, isNewBest, fed, kittens, kibbleTotal, maxCombo, kindnessGain }) {
    const stars = score >= 4200 ? 3 : score >= 2200 ? 2 : 1;
    $('summary-stars').innerHTML = [1, 2, 3].map((i) => `<i class="fa-solid fa-star ${i <= stars ? 'lit' : ''}"></i>`).join('');
    $('sum-score').textContent = score.toLocaleString('tr-TR');
    $('sum-best').hidden = !isNewBest;
    $('sum-fed').textContent = `${fed}/${NPC_CATS.length}`;
    $('sum-kittens').textContent = `${kittens}/3`;
    $('sum-kibble').textContent = kibbleTotal;
    $('sum-combo').textContent = `x${maxCombo}`;
    $('sum-kindness').textContent = `+${kindnessGain} İyilik Puanı`;
    this.showScreen('screen-summary');
  }

  flash() {
    const f = $('flash');
    f.classList.add('on');
    setTimeout(() => f.classList.remove('on'), 180);
  }

  setPhotoUI(filterLabel, poseLabel) {
    if ($('photo-filter-lbl')) $('photo-filter-lbl').textContent = filterLabel;
    if ($('photo-pose-lbl')) $('photo-pose-lbl').textContent = poseLabel;
  }

  applySettingsUI(cfg) {
    $('rng-music').value = Math.round(cfg.music * 100);
    $('rng-sfx').value = Math.round(cfg.sfx * 100);
    $('rng-sens').value = Math.round(cfg.sens * 100);
    $('chk-invert').checked = !!cfg.invertY;
    $('chk-snow').checked = !!cfg.snow;
    if ($('chk-ao')) $('chk-ao').checked = cfg.ao !== false;
    if ($('chk-agx')) $('chk-agx').checked = cfg.agx !== false;
    if ($('chk-cinematic')) $('chk-cinematic').checked = cfg.cinematic !== false;
    this.vibrationEnabled = cfg.vibration !== false;
    if ($('chk-vibration')) $('chk-vibration').checked = this.vibrationEnabled;
    if ($('chk-battery')) $('chk-battery').checked = Boolean(cfg.batterySaver);
    document.querySelectorAll('#seg-quality button').forEach((b) => {
      b.classList.toggle('active', b.dataset.q === cfg.quality);
    });
  }

  _bindEvents() {
    $('btn-play').onclick = () => this.h.onOpenSelect();
    $('btn-album').onclick = () => this.h.onOpenAlbum();
    $('btn-howto').onclick = () => { this.h.onClick(); this.openModal('screen-howto'); };
    $('btn-settings').onclick = () => { this.h.onClick(); this.openModal('screen-settings'); };
    const goApp = () => {
      this.h.onClick();
      if (window.self !== window.top) {
        try { window.parent.postMessage({ type: 'kampus3d:exit' }, location.origin); return; } catch { /* ignore */ }
      }
      if (location.pathname.includes('/oyun-3d')) location.href = '../index.html';
      else location.href = '/kampus-patileri/';
    };
    if ($('btn-back-app')) $('btn-back-app').onclick = goApp;
    if ($('btn-pause-app')) $('btn-pause-app').onclick = goApp;
    if ($('btn-clock-cycle')) $('btn-clock-cycle').onclick = () => this.h.onCycleTime();
    if ($('btn-weather')) $('btn-weather').onclick = () => this.h.onCycleWeather();
    if ($('btn-radio')) $('btn-radio').onclick = () => this.h.onCycleRadio();
    if ($('btn-cam')) $('btn-cam').onclick = () => this.h.onCycleCamera();
    if ($('btn-sense')) $('btn-sense').onclick = () => { if (this.h.onTriggerSense) this.h.onTriggerSense(); };
    if ($('btn-emote')) $('btn-emote').onclick = () => { if (this.h.onCycleEmote) this.h.onCycleEmote(); };
    if ($('btn-quest-toggle')) {
      $('btn-quest-toggle').onclick = () => {
        const list = $('quest-list');
        const open = list.classList.toggle('open');
        $('btn-quest-toggle').setAttribute('aria-expanded', String(open));
      };
    }
    if ($('btn-fullscreen')) {
      const fsBtn = $('btn-fullscreen');
      fsBtn.onclick = () => {
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen?.().catch(() => {});
        } else {
          document.exitFullscreen?.().catch(() => {});
        }
      };
      document.addEventListener('fullscreenchange', () => {
        fsBtn.innerHTML = `<i class="fa-solid ${document.fullscreenElement ? 'fa-compress' : 'fa-expand'}"></i>`;
      });
    }

    $('btn-select-back').onclick = () => this.h.onBackToMenu();
    $('btn-cat-prev').onclick = () => this.renderSelect(this.selIdx - 1);
    $('btn-cat-next').onclick = () => this.renderSelect(this.selIdx + 1);
    document.querySelectorAll('.mode-btn').forEach((b) => {
      b.onclick = () => {
        this.h.onClick();
        this.mode = b.dataset.mode;
        document.querySelectorAll('.mode-btn').forEach((x) => x.classList.toggle('active', x === b));
      };
    });
    $('btn-start').onclick = () => this.h.onStartGame(this.selIdx, this.mode);

    $('btn-pause').onclick = () => this.h.onPause();
    $('btn-resume').onclick = () => this.h.onResume();
    if ($('btn-pause-photo')) $('btn-pause-photo').onclick = () => { if (this.h.onOpenPhoto) this.h.onOpenPhoto(); };
    $('btn-pause-album').onclick = () => this.h.onOpenAlbum();
    $('btn-pause-settings').onclick = () => { this.h.onClick(); this.openModal('screen-settings'); };
    $('btn-pause-howto').onclick = () => { this.h.onClick(); this.openModal('screen-howto'); };
    $('btn-quit').onclick = () => this.h.onQuitToMenu();

    $('btn-replay').onclick = () => this.h.onStartGame(this.selIdx, this.mode);
    $('btn-summary-menu').onclick = () => this.h.onQuitToMenu();

    $('btn-photo-shot').onclick = () => this.h.onPhotoShot();
    $('btn-photo-exit').onclick = () => this.h.onPhotoExit();
    if ($('btn-photo-filter')) $('btn-photo-filter').onclick = () => { if (this.h.onPhotoFilter) this.h.onPhotoFilter(); };
    if ($('btn-photo-pose')) $('btn-photo-pose').onclick = () => { if (this.h.onPhotoPose) this.h.onPhotoPose(); };

    document.querySelectorAll('[data-close]').forEach((b) => {
      b.onclick = () => { this.h.onClick(); this.closeModal(b.dataset.close); };
    });
    ['screen-settings', 'screen-album', 'screen-howto'].forEach((id) => {
      const m = $(id);
      if (m) {
        m.addEventListener('click', (e) => {
          if (e.target === m) { this.h.onClick(); this.closeModal(id); }
        });
      }
    });

    // Ayarlar
    document.querySelectorAll('#seg-quality button').forEach((b) => {
      b.onclick = () => {
        this.h.onClick();
        document.querySelectorAll('#seg-quality button').forEach((x) => x.classList.toggle('active', x === b));
        this.h.onSettingChange({ quality: b.dataset.q });
      };
    });
    $('rng-music').oninput = (e) => this.h.onSettingChange({ music: e.target.value / 100 });
    $('rng-sfx').oninput = (e) => this.h.onSettingChange({ sfx: e.target.value / 100 });
    $('rng-sens').oninput = (e) => this.h.onSettingChange({ sens: e.target.value / 100 });
    $('chk-invert').onchange = (e) => this.h.onSettingChange({ invertY: e.target.checked });
    $('chk-snow').onchange = (e) => this.h.onSettingChange({ snow: e.target.checked });
    if ($('chk-ao')) $('chk-ao').onchange = (e) => this.h.onSettingChange({ ao: e.target.checked });
    if ($('chk-agx')) $('chk-agx').onchange = (e) => this.h.onSettingChange({ agx: e.target.checked });
    if ($('chk-cinematic')) $('chk-cinematic').onchange = (e) => this.h.onSettingChange({ cinematic: e.target.checked });
    if ($('chk-vibration')) $('chk-vibration').onchange = (e) => {
      this.vibrationEnabled = e.target.checked;
      if (!this.vibrationEnabled && navigator.vibrate) {
        try { navigator.vibrate(0); } catch { /* ignore */ }
      }
      this.h.onSettingChange({ vibration: e.target.checked });
    };
    if ($('chk-battery')) $('chk-battery').onchange = (e) => {
      this.h.onSettingChange({ batterySaver: e.target.checked });
    };
    window.addEventListener('storage', (e) => {
      if (e.key === 'kampus_patileri_vibration') {
        const on = e.newValue !== '0';
        this.vibrationEnabled = on;
        if ($('chk-vibration')) $('chk-vibration').checked = on;
      } else if (e.key === 'kampus_patileri_battery_saver') {
        const on = e.newValue === '1';
        if ($('chk-battery')) $('chk-battery').checked = on;
        this.h.onSettingChange({ batterySaver: on });
      }
    });
  }

  _bindTouch() {
    const haptic = (ms = 12) => {
      if (!this.vibrationEnabled) return;
      try {
        if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) {
          navigator.vibrate(ms);
        }
      } catch { /* ignore */ }
    };

    const zone = $('joy-zone') || $('joystick');
    const joy = $('joystick'), knob = $('joystick-knob');
    let jId = null, cx = 0, cy = 0, autoSprint = false;
    const maxR = 48;

    const resetJoy = () => {
      jId = null;
      autoSprint = false;
      joy.classList.remove('active', 'sprinting');
      joy.style.left = '';
      joy.style.top = '';
      joy.style.bottom = '';
      knob.style.transform = 'translate(0, 0)';
      this.h.onTouchMove(0, 0);
      this.h.onTouchSprint(false);
    };

    zone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (jId !== null) return;
      jId = e.pointerId;
      const zr = zone.getBoundingClientRect();
      const clampedX = Math.max(62, Math.min(zr.width - 54, e.clientX - zr.left));
      const clampedY = Math.max(62, Math.min(zr.height - 62, e.clientY - zr.top));
      joy.style.left = `${clampedX - 58}px`;
      joy.style.top = `${clampedY - 58}px`;
      joy.style.bottom = 'auto';
      joy.classList.add('active');
      cx = zr.left + clampedX;
      cy = zr.top + clampedY;
      try { zone.setPointerCapture(jId); } catch { /* ignore */ }
      haptic(8);
    }, { passive: false });

    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== jId) return;
      e.preventDefault();
      let dx = e.clientX - cx, dy = e.clientY - cy;
      const d = Math.hypot(dx, dy);
      if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.h.onTouchMove(dx / maxR, dy / maxR);
      const wantSprint = d > maxR * 0.82;
      if (wantSprint !== autoSprint) {
        autoSprint = wantSprint;
        joy.classList.toggle('sprinting', autoSprint);
        this.h.onTouchSprint(autoSprint);
      }
    }, { passive: false });

    const endJoy = (e) => {
      if (e.pointerId !== jId) return;
      resetJoy();
    };
    zone.addEventListener('pointerup', endJoy);
    zone.addEventListener('pointercancel', endJoy);
    window.addEventListener('blur', resetJoy);
    document.addEventListener('visibilitychange', () => { if (document.hidden) resetJoy(); });

    const bindTap = (id, fn, ms = 14) => {
      const btn = $(id);
      if (!btn) return;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        haptic(ms);
        fn();
      }, { passive: false });
    };
    bindTap('tbtn-pounce', () => this.h.onTouchPounce(), 20);
    bindTap('tbtn-meow', () => this.h.onTouchMeow(), 12);
    bindTap('tbtn-interact', () => this.h.onTouchInteract(), 18);
    bindTap('tbtn-crouch', () => { if (this.h.onTouchCrouch) this.h.onTouchCrouch(); }, 10);
    bindTap('tbtn-ability', () => { if (this.h.onTouchAbility) this.h.onTouchAbility(); }, 22);
    let cancelJ = () => {};
    const jmp = $('tbtn-jump');
    if (jmp) {
      let holdT = null;
      let jmpPtrId = null;
      cancelJ = () => {
        if (holdT) { clearTimeout(holdT); holdT = null; }
        jmpPtrId = null;
      };
      jmp.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        if (jmpPtrId !== null) return;
        jmpPtrId = e.pointerId;
        try { jmp.setPointerCapture(jmpPtrId); } catch { /* ignore */ }
        haptic(14);
        if (holdT) clearTimeout(holdT);
        holdT = setTimeout(() => {
          holdT = null;
          if (this.h.onTouchChargeStart) this.h.onTouchChargeStart();
        }, 220);
      }, { passive: false });
      const relJ = (e) => {
        if (e.pointerId !== jmpPtrId) return;
        cancelJ();
        if (this.h.onTouchChargeEnd) this.h.onTouchChargeEnd();
      };
      jmp.addEventListener('pointerup', relJ);
      jmp.addEventListener('pointercancel', (e) => {
        if (e.pointerId !== jmpPtrId) return;
        cancelJ();
      });
      window.addEventListener('blur', cancelJ);
      document.addEventListener('visibilitychange', () => { if (document.hidden) cancelJ(); });
    }
    this.resetTouch = () => {
      resetJoy();
      cancelJ();
    };
  }
}

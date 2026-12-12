// Inserted into the game module by build-friends-client.cjs.
const friendsUI = (() => {
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;right:12px;top:12px;z-index:2500';
  const ui = host.attachShadow({ mode: 'open' });
  ui.innerHTML = `
    <style>
      @import url("https://fonts.googleapis.com/css2?family=Noto+Sans+Mono:wght@400;600;700&display=swap");
      :host{color:#eee;font:13px "Noto Sans Mono",monospace} *{box-sizing:border-box} [hidden]{display:none!important}
      #ownerTag{display:inline-block;background:#422f10;color:#ffdc7b;border:1px solid #a77924;border-radius:5px;padding:5px;font-weight:700}
      #playerRole{color:#ffdc7b;font-weight:700}
      #toggle span{display:inline-block;transition:transform .15s}
      #toggle[aria-expanded=true] span{transform:rotate(180deg)}
      .tabs{display:flex;flex-wrap:wrap;gap:4px;margin:8px 0}
      .tabs button{padding:5px}.tabs [aria-selected=true]{background:#7055b4;color:#fff}
      #banScreen{position:fixed;inset:0;display:grid;place-items:center;text-align:center;padding:22px;background:radial-gradient(circle,#820f18,#190006 72%);z-index:2147483647}
      #banScreen img{display:block;width:min(220px,42vw);height:auto;filter:grayscale(1) sepia(1) saturate(8) hue-rotate(308deg);margin:0 auto 18px}
      #banScreen h1{font-size:clamp(21px,5vw,44px);color:#ff747d}
      #banScreen p{font-size:clamp(14px,2vw,21px);color:#ffc5c8}
      button,input{font:inherit;color:inherit;background:#29293b;border:1px solid #686584;border-radius:5px;padding:6px}
      select{font:inherit;color:inherit;background:#29293b;border:1px solid #686584;border-radius:5px;padding:5px;max-width:100%}
      button{cursor:pointer}.panel{width:min(310px,85vw);max-height:75vh;overflow:auto;margin-top:5px;padding:12px;background:#181825f5;border:1px solid #7565ad;border-radius:8px}
      form,label,p{margin:6px 0}label{display:block}input[type=range]{width:120px;vertical-align:middle}.row{display:flex;gap:5px}.row input{min-width:0;flex:1}
      small{display:block;color:#d3c6ff}hr{border:0;border-top:1px solid #554a75}h3{margin:4px 0}
    </style>
    <button id="toggle" type="button" aria-controls="panel" aria-expanded="false">Friends & Settings <span aria-hidden="true">▾</span></button>
    <button id="ownerButton" type="button" hidden>Owner Menu</button>
    <span id="ownerTag" hidden>OWNER</span>
    <span id="playerRole" hidden></span>
    <div class="panel" id="panel" hidden>
      <h3>Friends server</h3><small id="status" role="status">Connecting…</small>
      <form id="join" class="row"><input id="room" maxlength="8" placeholder="Room code" aria-label="Room code" autocomplete="off" required><button>Join</button></form>
      <button id="rejoin" type="button" hidden>Rejoin saved room</button>
      <small id="roomList"></small><hr>
      <label>Fur color <input id="fur" type="color"></label>
      <small>Coins and bolts · 999,999,999 each</small>
      <hr><h3>Graphics</h3>
      <label>Preset <select id="quality"><option>Chromebook</option><option>Balanced</option><option>High</option></select></label>
      <label>Render distance <input id="distance" type="range" min="24" max="90" value="34"><output id="distanceValue"></output></label>
      <label>Resolution <input id="resolution" type="range" min="50" max="150" value="75" step="5"><output id="resolutionValue"></output></label>
      <label><input type="checkbox" id="reflections"> Mirror reflections</label>
      <small id="fps"></small>
    </div>
    <div class="panel" id="owner" hidden>
      <h3>Owner menu</h3>
      <form id="claim" class="row"><input id="code" type="password" inputmode="numeric" maxlength="5" aria-label="Owner code" placeholder="Owner code" autocomplete="off" required><button>Unlock</button></form>
      <small id="ownerStatus" role="status"></small>
      <div id="tools" hidden>
        <div class="tabs" role="tablist" aria-label="Owner tools">
          <button type="button" role="tab" data-tab="movement" aria-selected="true">Movement</button>
          <button type="button" role="tab" data-tab="visual" aria-selected="false">Visual</button>
          <button type="button" role="tab" data-tab="fun" aria-selected="false">Fun</button>
          <button type="button" role="tab" data-tab="op" aria-selected="false">OP</button>
          <button type="button" role="tab" data-tab="other" aria-selected="false">Other</button>
        </div>
        <section id="movement" role="tabpanel">
        <label><input id="flight" type="checkbox"> Noclip flight</label>
        <small>WASD to fly, E / Q to rise or descend.</small>
        <label>Flight speed <input id="flightSpeed" type="range" min="2" max="25" value="8"></label>
        <label>Movement speed <input id="speed" type="range" min="1" max="5" value="1" step=".25"></label>
        <label>Jump power <input id="jump" type="range" min="1" max="3" value="1" step=".25"></label>
        <label><input id="glide" type="checkbox"> Glide while holding Space</label>
        <label><input id="moon" type="checkbox"> Low gravity</label>
        <label><input id="hover" type="checkbox"> Hover while holding H</label>
        <label><input id="dash" type="checkbox"> Dash with X</label>
        <label><input id="jet" type="checkbox"> Jetpack while holding J</label>
        </section>
        <section id="visual" role="tabpanel" hidden>
        <label><input id="rainbow" type="checkbox"> Rainbow fur</label>
        <label>Camera FOV <input id="fov" type="range" min="55" max="110" value="75"></label>
        <label><input id="nightVision" type="checkbox"> Brighten dark areas</label>
        </section>
        <section id="fun" role="tabpanel" hidden>
        <h4>Shared orbit bots</h4>
        <label>Bot name <input id="botName" maxlength="12" value="Orbit"></label>
        <label>Number of bots <input id="botCount" type="number" min="1" max="6" value="3"></label>
        <button id="spawnBots" type="button">Spawn bots</button>
        <button id="clearBots" type="button">Remove my bots</button>
        <small id="botStatus"></small>
        </section>
        <section id="op" role="tabpanel" hidden>
        <h4>Room moderation</h4>
        <label>Player <select id="players" aria-label="Player"></select></label>
        <button id="refreshPlayers" type="button">Refresh players</button>
        <label>Role <select id="role" aria-label="Role"><option value="VIP">VIP</option><option value="MOD">MOD</option><option value="BUILDER">BUILDER</option><option value="">No role</option></select></label>
        <button id="grant" type="button">Set role tag</button>
        <label>Ban reason <select id="reason" aria-label="Ban reason">
          <option>Harassment</option><option>Cheating</option><option>Spamming</option><option>Inappropriate language</option><option>Disrupting the room</option>
        </select></label>
        <label>Duration <input id="duration" type="number" min="1" value="1">
          <select id="unit" aria-label="Ban duration unit">
            <option value="1">Seconds</option><option value="60">Minutes</option><option value="3600">Hours</option><option value="86400">Days</option><option value="2592000">Months (30 days)</option><option value="permanent">Permanent</option>
          </select>
        </label>
        <button id="ban" type="button">Ban selected player</button>
        <label>Active bans <select id="banned" aria-label="Banned player"></select></label>
        <button id="unban" type="button">Lift selected ban</button>
        </section>
        <section id="other" role="tabpanel" hidden>
        <button id="spawn" type="button">Return to spawn</button>
        <button id="savePoint" type="button">Save checkpoint</button>
        <button id="returnPoint" type="button" disabled>Return to checkpoint</button>
        <button id="logout" type="button">Lock owner menu</button>
        </section>
      </div>
    </div>
    <div id="banScreen" hidden role="alert"><div>
      <img alt="" src="assets/tex/Gilla_LoadingSanta.jpg">
      <h1 id="banTitle"></h1><p id="banReason"></p><p id="banTime"></p>
      <button id="banRetry" type="button" hidden>Return to main menu</button>
    </div></div>`;
  document.body.appendChild(host);
  const get = id => ui.getElementById(id);
  const ownerStorage = 'lilla2.owner.session';
  let authorized = false, rainbow = false, flightStart = null;
  let checkpoint = null, dashReady = 0, dashPending = false;
  const banStorage = 'lilla2.roomBan';
  let blocked = false, banTimer = null;
  function formatDuration(seconds) {
    const units = [[2592000, 'month'], [86400, 'day'], [3600, 'hour'], [60, 'minute'], [1, 'second']];
    for (const [size, name] of units) {
      if (seconds >= size && (seconds % size === 0 || size === 1)) {
        const count = Math.floor(seconds / size);
        return count + ' ' + name + (count === 1 ? '' : 's');
      }
    }
    return '1 second';
  }
  function showBan(ban) {
    blocked = true;
    host.style.zIndex = '2147483647';
    get('banScreen').hidden = false;
    get('banTitle').textContent = ban.until === null ? "YOU’RE PERMANENTLY BANNED" :
      "YOU’RE TEMPORARILY BANNED FOR " + formatDuration(ban.duration).toUpperCase();
    get('banReason').textContent = 'FOR ' + String(ban.reason).toUpperCase();
    clearInterval(banTimer);
    if (ban.until === null) {
      get('banTime').textContent = '';
      get('banRetry').textContent = 'Check ban status';
      get('banRetry').hidden = false;
      return;
    }
    get('banRetry').textContent = 'Return to main menu';
    const update = () => {
      const seconds = Math.ceil((ban.until - Date.now()) / 1000);
      get('banTime').textContent = seconds > 0 ? formatDuration(seconds) + ' remaining' : 'Ban expired';
      get('banRetry').hidden = seconds > 0;
      if (seconds <= 0) clearInterval(banTimer);
    };
    banTimer = setInterval(update, 250);
    update();
  }
  get('banRetry').onclick = () => {
    try { sessionStorage.removeItem(banStorage); } catch {}
    location.reload();
  };
  try {
    const savedBan = JSON.parse(sessionStorage.getItem(banStorage));
    if (savedBan) showBan(savedBan);
  } catch {}
  const graphicsKey = 'lilla2.graphics.v1';
  function applyGraphics() {
    const distance = Number(get('distance').value);
    const resolution = Number(get('resolution').value);
    get('distanceValue').value = distance + ' m';
    get('resolutionValue').value = resolution + '%';
    if (MODE !== 'vr' && !renderer.xr.isPresenting) {
      VIEW_DIST = distance;
      camera.far = distance;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(devicePixelRatio, resolution / 100));
    }
  }
  function saveGraphics() {
    try { localStorage.setItem(graphicsKey, JSON.stringify({
      quality: get('quality').value, distance: get('distance').value,
      resolution: get('resolution').value, reflections: get('reflections').checked
    })); } catch {}
  }
  try {
    const saved = JSON.parse(localStorage.getItem(graphicsKey));
    if (saved && ['Chromebook', 'Balanced', 'High'].includes(saved.quality)) {
      get('quality').value = saved.quality;
      if (Number.isFinite(Number(saved.distance))) get('distance').value = saved.distance;
      if (Number.isFinite(Number(saved.resolution))) get('resolution').value = saved.resolution;
      get('reflections').checked = saved.reflections === true;
    }
  } catch {}
  get('quality').onchange = () => {
    const [distance, resolution, reflections] = {
      Chromebook: [34, 75, false], Balanced: [50, 100, true], High: [75, 150, true]
    }[get('quality').value];
    get('distance').value = distance;
    get('resolution').value = resolution;
    get('reflections').checked = reflections;
    applyGraphics();
    saveGraphics();
  };
  for (const id of ['distance', 'resolution', 'reflections']) get(id).onchange = () => { applyGraphics(); saveGraphics(); };
  let frames = 0, fpsSince = performance.now();
  const active = () => authorized && net.open && playing && MODE === 'pc' && !renderer.xr.isPresenting;
  function getToken() { try { return localStorage.getItem(ownerStorage); } catch { return null; } }
  function stopFlight(restore) {
    get('flight').checked = false;
    if (restore && flightStart) teleport(flightStart.toArray());
    flightStart = null;
  }
  function setOwner(ok) {
    authorized = ok;
    get('tools').hidden = !ok;
    get('claim').hidden = ok;
    get('ownerButton').hidden = !ok;
    get('ownerTag').hidden = !ok;
    if (!ok) {
      stopFlight(true);
      if (rainbow) setLocalColor(colorHex());
      rainbow = false;
      renderer.domElement.style.filter = '';
      camera.fov = 75;
      camera.updateProjectionMatrix();
    }
  }
  get('toggle').onclick = () => {
    get('fur').value = colorHex();
    get('panel').hidden = !get('panel').hidden;
    get('toggle').setAttribute('aria-expanded', String(!get('panel').hidden));
  };
  get('ownerButton').onclick = () => {
    get('owner').hidden = !get('owner').hidden;
    if (!get('owner').hidden) net.send({ t: 'ownerRoster' });
  };
  const tabs = [...ui.querySelectorAll('[data-tab]')];
  for (const tab of tabs) tab.onclick = () => {
    for (const other of tabs) {
      other.setAttribute('aria-selected', String(other === tab));
      get(other.dataset.tab).hidden = other !== tab;
    }
    if (tab.dataset.tab === 'op' || tab.dataset.tab === 'fun') net.send({ t: 'ownerRoster' });
  };
  const action = (t, fields = {}) => { if (authorized) net.send({ t, ...fields }); };
  get('spawnBots').onclick = () => action('ownerBots', { count: Number(get('botCount').value), name: get('botName').value });
  get('clearBots').onclick = () => action('ownerBots', { count: 0 });
  get('refreshPlayers').onclick = () => action('ownerRoster');
  get('grant').onclick = () => {
    if (get('players').value) action('ownerRole', { id: Number(get('players').value), role: get('role').value });
  };
  get('unit').onchange = () => { get('duration').disabled = get('unit').value === 'permanent'; };
  get('ban').onclick = () => {
    const select = get('players');
    if (!select.value) { get('ownerStatus').textContent = 'Choose a player first.'; return; }
    const unit = get('unit').value;
    const duration = unit === 'permanent' ? null : Number(get('duration').value) * Number(unit);
    if (duration !== null && (!Number.isSafeInteger(duration) || duration < 1 || duration > 31_536_000)) {
      get('ownerStatus').textContent = 'Choose a duration between 1 second and 365 days.';
      return;
    }
    const label = select.selectedOptions[0].textContent;
    if (!window.confirm('Ban ' + label + (duration === null ? ' permanently?' : ' for ' + formatDuration(duration) + '?'))) return;
    action('ownerBan', { id: Number(select.value), duration, reason: get('reason').value });
  };
  get('unban').onclick = () => { if (get('banned').value) action('ownerUnban', { id: get('banned').value }); };
  function populate(select, options, empty) {
    const previous = select.value;
    select.replaceChildren(new Option(empty, ''), ...options.map(([label, value]) => new Option(label, value)));
    if ([...select.options].some(option => option.value === previous)) select.value = previous;
  }
  function enterRoom(code) {
    joinRoom(code.trim().toUpperCase());
    get('status').textContent = 'Joining room…';
  }
  get('room').value = profile.room;
  get('join').onsubmit = event => { event.preventDefault(); enterRoom(get('room').value); };
  get('rejoin').onclick = () => enterRoom(profile.room);
  get('fur').oninput = () => {
    const hex = get('fur').value;
    profile.rgb = [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * 9 / 255));
    saveProfile();
    applyColor();
  };
  get('claim').onsubmit = event => {
    event.preventDefault();
    if (!net.open) { get('ownerStatus').textContent = 'Wait for the friends server to connect.'; return; }
    net.send({ t: 'ownerClaim', code: get('code').value });
    get('code').value = '';
  };
  get('flight').onchange = () => {
    if (get('flight').checked) flightStart = rig.position.clone();
    else stopFlight(true);
  };
  get('spawn').onclick = () => {
    if (!active()) return;
    stopFlight(false);
    const spawn = baseSpawn(); teleport(spawn.pos, spawn.fwd);
  };
  get('savePoint').onclick = () => {
    if (!active() || waitingSpawn || flightStart) return;
    checkpoint = rig.position.toArray();
    get('returnPoint').disabled = false;
  };
  get('returnPoint').onclick = () => {
    if (!active() || !checkpoint) return;
    stopFlight(false);
    teleport(checkpoint);
  };
  get('logout').onclick = () => {
    try { localStorage.removeItem(ownerStorage); } catch {}
    setOwner(false);
    net.send({ t: 'ownerRelease' });
    get('ownerStatus').textContent = 'Owner menu locked.';
  };
  for (const type of ['keydown', 'keyup', 'mousedown', 'pointerdown', 'click']) {
    ui.addEventListener(type, event => event.stopPropagation());
  }
  window.addEventListener('keydown', event => {
    if (!authorized && event.altKey && event.shiftKey && event.code === 'KeyO' && !event.repeat) {
      event.preventDefault();
      get('owner').hidden = !get('owner').hidden;
      if (!get('owner').hidden && !authorized) get('code').focus();
    }
  }, true);
  window.addEventListener('keydown', event => {
    if (active() && get('dash').checked && event.code === 'KeyX' && !event.repeat) dashPending = true;
    if (!playing || MODE !== 'pc' || renderer.xr.isPresenting || !['ROOM', 'COLOR'].includes(OS_PAGES[os.page])) return;
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || event.target.closest?.('input,textarea,button,[contenteditable]')) return;
    if (/^Digit[0-9]$/.test(event.code) || /^Numpad[0-9]$/.test(event.code)) osKey(event.code.slice(-1));
  });
  return {
    graphics: applyGraphics,
    get blocked() { return blocked; },
    get reflections() { return MODE === 'vr' || get('reflections').checked; },
    connect() {
      get('status').textContent = 'Connected. Enter the shared room code.';
      get('rejoin').hidden = !profile.room;
      const token = getToken();
      if (token) net.send({ t: 'ownerAuth', token });
    },
    disconnect() {
      if (authorized) setOwner(false);
      dashPending = false;
      get('status').textContent = 'Disconnected. Retrying…';
      get('roomList').textContent = '';
    },
    message(m) {
      if (m.t === 'friendsBan') {
        const ban = { until: m.until, duration: m.duration, reason: m.reason };
        if (playing) {
          try { sessionStorage.setItem(banStorage, JSON.stringify(ban)); location.reload(); }
          catch { showBan(ban); }
        } else showBan(ban);
        return true;
      }
      if (m.t === 'friendsRole') {
        get('playerRole').textContent = m.title;
        get('playerRole').hidden = !m.title;
        return true;
      }
      if (m.t === 'ownerRoster') {
        populate(get('players'), m.players.map(p => [p.name + (p.title ? ' · ' + p.title : ''), p.id]), 'Select a player');
        populate(get('banned'), m.banned.map(p => [p.name + ' · ' + p.reason, p.id]), 'Select a ban');
        get('botStatus').textContent = m.bots + ' / 6 bots active in the room.';
        return true;
      }
      if (m.t === 'ownerResult') {
        get('ownerStatus').textContent = m.text;
        if (!get('fun').hidden) net.send({ t: 'ownerRoster' });
        return true;
      }
      if (m.t === 'friendsOwner') {
        if (m.ok && m.token) {
          try {
            localStorage.setItem(ownerStorage, m.token);
            sessionStorage.setItem('lilla2.openOwner', '1');
          }
          catch { setOwner(true); get('ownerStatus').textContent = 'Owner active for this session.'; return true; }
          location.reload();
        } else {
          setOwner(m.ok === true);
          if (m.ok) try {
            if (sessionStorage.getItem('lilla2.openOwner')) {
              sessionStorage.removeItem('lilla2.openOwner');
              get('owner').hidden = false;
            }
          } catch {}
          get('ownerStatus').textContent = m.ok ? 'Owner verified.' : m.reason || 'Enter the owner code.';
        }
        return true;
      }
      if (m.t === 'welcome') {
        if (blocked && m.room) {
          blocked = false;
          get('banScreen').hidden = true;
          clearInterval(banTimer);
          try { sessionStorage.removeItem(banStorage); } catch {}
        }
        get('status').textContent = m.room ? 'In room ' + m.room : 'Enter the shared room code.';
        get('rejoin').hidden = !!m.room || !profile.room;
      }
      if (m.t === 'error') get('status').textContent = m.msg;
      if (m.t === 'pong' && m.rooms) get('roomList').textContent = m.rooms.map(([room, count]) => room + ' · ' + count + ' online').join(', ');
      return false;
    },
    get flying() { return active() && get('flight').checked; },
    fly(direction, dt) {
      if (!this.flying) return false;
      direction.y = Number(keys.has('KeyE')) - Number(keys.has('KeyQ'));
      rig.position.addScaledVector(direction.normalize(), dt * Number(get('flightSpeed').value));
      gorilla.velocity.set(0, 0, 0);
      input.jump = false;
      walkAnimate(dt, false);
      return true;
    },
    speed() { return active() ? Number(get('speed').value) : 1; },
    jump() { return active() ? Number(get('jump').value) : 1; },
    step(grounded, dt) {
      if (!active()) return;
      if (!grounded && get('moon').checked) gorilla.velocity.y += CFG.gravity * dt * 0.7;
      if (get('hover').checked && keys.has('KeyH')) gorilla.velocity.y = CFG.gravity * dt;
      if (get('jet').checked && keys.has('KeyJ')) {
        gorilla.velocity.y = Math.min(10, gorilla.velocity.y + (CFG.gravity + 22) * dt);
        walk.airUntil = clock.t + 0.12;
      }
      if (dashPending && performance.now() >= dashReady) {
        const direction = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
        gorilla.velocity.x = direction.x * 12;
        gorilla.velocity.z = direction.z * 12;
        dashReady = performance.now() + 850;
      }
      dashPending = false;
      if (get('glide').checked && keys.has('Space')) gorilla.velocity.y = Math.max(-1.1, gorilla.velocity.y);
    },
    visuals() {
      frames++;
      const now = performance.now();
      if (now - fpsSince >= 750) {
        if (!get('panel').hidden) get('fps').textContent = Math.round(frames * 1000 / (now - fpsSince)) + ' FPS';
        frames = 0;
        fpsSince = now;
      }
      if (!active()) return;
      renderer.domElement.style.filter = get('nightVision').checked ? 'brightness(1.8)' : '';
      const fov = Number(get('fov').value);
      if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
      if (get('rainbow').checked) { setLocalColor(rgbHex(clock.t / 4)); rainbow = true; }
      else if (rainbow) { setLocalColor(colorHex()); rainbow = false; }
    }
  };
})();

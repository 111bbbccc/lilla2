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
      button,input{font:inherit;color:inherit;background:#29293b;border:1px solid #686584;border-radius:5px;padding:6px}
      button{cursor:pointer}.panel{width:min(310px,85vw);max-height:75vh;overflow:auto;margin-top:5px;padding:12px;background:#181825f5;border:1px solid #7565ad;border-radius:8px}
      form,label,p{margin:6px 0}label{display:block}input[type=range]{width:120px;vertical-align:middle}.row{display:flex;gap:5px}.row input{min-width:0;flex:1}
      small{display:block;color:#d3c6ff}hr{border:0;border-top:1px solid #554a75}h3{margin:4px 0}
    </style>
    <button id="toggle" type="button">Friends & Settings</button>
    <button id="ownerButton" type="button" hidden>Owner Menu</button>
    <span id="ownerTag" hidden>OWNER</span>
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
        <label><input id="flight" type="checkbox"> Noclip flight</label>
        <small>WASD to fly, E / Q to rise or descend.</small>
        <label>Flight speed <input id="flightSpeed" type="range" min="2" max="25" value="8"></label>
        <label>Movement speed <input id="speed" type="range" min="1" max="5" value="1" step=".25"></label>
        <label>Jump power <input id="jump" type="range" min="1" max="3" value="1" step=".25"></label>
        <label><input id="glide" type="checkbox"> Glide while holding Space</label>
        <label><input id="moon" type="checkbox"> Low gravity</label>
        <label><input id="hover" type="checkbox"> Hover while holding H</label>
        <label><input id="dash" type="checkbox"> Dash with X</label>
        <label><input id="rainbow" type="checkbox"> Rainbow fur</label>
        <label>Camera FOV <input id="fov" type="range" min="55" max="110" value="75"></label>
        <button id="spawn" type="button">Return to spawn</button>
        <button id="savePoint" type="button">Save checkpoint</button>
        <button id="returnPoint" type="button" disabled>Return to checkpoint</button>
        <button id="logout" type="button">Lock owner menu</button>
      </div>
    </div>`;
  document.body.appendChild(host);
  const get = id => ui.getElementById(id);
  const ownerStorage = 'lilla2.owner.session';
  let authorized = false, rainbow = false, flightStart = null;
  let checkpoint = null, dashReady = 0, dashPending = false;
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
      camera.fov = 75;
      camera.updateProjectionMatrix();
    }
  }
  get('toggle').onclick = () => {
    get('fur').value = colorHex();
    get('panel').hidden = !get('panel').hidden;
  };
  get('ownerButton').onclick = () => { get('owner').hidden = !get('owner').hidden; };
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
      const fov = Number(get('fov').value);
      if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
      if (get('rainbow').checked) { setLocalColor(rgbHex(clock.t / 4)); rainbow = true; }
      else if (rainbow) { setLocalColor(colorHex()); rainbow = false; }
    }
  };
})();

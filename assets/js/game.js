(() => {
  const elements = ["Kim", "Mộc", "Thủy", "Hỏa", "Thổ"];
  const colors = { Kim: "#f4d36f", "Mộc": "#72d99a", "Thủy": "#70c5ff", "Hỏa": "#ff8175", "Thổ": "#c6a4ff" };
  // 14 slot mẫu. Tên môn phái/chiêu thức sẽ thay theo danh sách phiên bản game bạn chọn.
  let towers = elements.flatMap((element, ei) => Array.from({ length: ei === 4 ? 2 : 3 }, (_, n) => {
    const id = `${element.toUpperCase()}-${String(n + 1).padStart(2, "0")}`;
    const rangeClass = ["melee", "mid", "long"][n] || "mid";
    return {
    id, element, rangeClass, label: `${element} ${n + 1}`, cost: 90 + n * 35,
    damage: 17 + n * 7, defense: 8 + ei * 2 + n * 3, maxHealth: 100 + (8 + ei * 2 + n * 3) * 10, range: [100, 200, 500][n] || 200, rate: 1.25 - n * .12,
    skills: [
      { id: `${id}-ACTIVE`, name: "Tuyệt kỹ", element, isDamage: true, type: "active", effect: "single", damage: 2, cd: 8 + n * 2 },
      { id: `${id}-PASSIVE`, name: "Tâm pháp", element, isDamage: false, type: "passive", effect: "damageBuff", buffType: "damageMultiplier", buffValue: 1.35, cd: 12 },
      { id: `${id}-TALISMAN`, name: "Bùa chú", element, isDamage: true, type: "talisman", effect: "area", damage: 1.2, cd: 18 + ei }
    ]
  };
  }));
  const canvas = document.querySelector("#battlefield"), ctx = canvas.getContext("2d");
  const COLS = 18, ROWS = 9, CELL = 50;
  const state = { gold: 300, lives: 20, wave: 0, map: 1, running: false, selected: null, towers: [], enemies: [], shots: [], last: performance.now(), spawn: 0, spawned: 0, total: 0, turnstileToken: "", turnstileWidgetId: null };
  let path = [], pathKeys = new Set();
  function generateMap() {
    const cells = [{ c: 0, r: 2 + Math.floor(Math.random() * (ROWS - 4)) }];
    let c = 0, r = cells[0].r;
    const checkpoints = [3, 6, 9, 12, 15, COLS - 1];
    checkpoints.forEach((endC, index) => {
      for (let nextC = c + 1; nextC <= endC; nextC++) cells.push({ c: nextC, r });
      c = endC;
      if (index < checkpoints.length - 1) {
        let nextR = Math.floor(Math.random() * ROWS);
        if (nextR === r) nextR = (r + 2 + Math.floor(Math.random() * (ROWS - 2))) % ROWS;
        const step = nextR > r ? 1 : -1;
        while (r !== nextR) { r += step; cells.push({ c, r }); }
      }
    });
    path = cells.map(({ c: col, r: row }) => ({ c: col, r: row, x: (col + .5) / COLS, y: (row + .5) / ROWS }));
    pathKeys = new Set(cells.map(({ c: col, r: row }) => `${col},${row}`));
  }
  generateMap();
  const relation = { Kim: "Mộc", Mộc: "Thổ", Thổ: "Thủy", Thủy: "Hỏa", Hỏa: "Kim" }; // Ngũ hành tương khắc
  const list = document.querySelector("#tower-list");
  const buildDialog = document.querySelector("#build-dialog"), towerDialog = document.querySelector("#tower-dialog");
  let buildPad = null;
  function renderTowerChoices() {
    list.replaceChildren();
    towers.forEach((tower) => {
      const button = document.createElement("button"); button.className = "tower-choice"; button.type = "button";
      const title = document.createElement("strong"); title.textContent = tower.label;
      const rangeNames = { melee: "Cận chiến", mid: "Tầm trung", long: "Tầm xa" };
      const meta = document.createElement("small"); meta.textContent = `${rangeNames[tower.rangeClass] || "Tầm trung"} · ${tower.cost} 🪙`;
      button.append(title, meta); button.style.borderTop = `3px solid ${colors[tower.element]}`;
      button.addEventListener("click", () => buildTower(tower)); list.append(button);
    });
  }
  renderTowerChoices();
  function loadGameConfig() {
    const api = window.GAME_CONFIG?.SHEETS_API_URL;
    if (!api) return;
    const callback = `gameConfig_${Date.now()}`, script = document.createElement("script");
    window[callback] = (data) => {
      if (Array.isArray(data?.towers) && Array.isArray(data?.skills)) {
        const skillsByTower = new Map();
        data.skills.forEach((raw) => {
          const skill = { ...raw, id: String(raw.id), name: String(raw.name), element: String(raw.element), isDamage: raw.isDamage === true || String(raw.isDamage).toLowerCase() === "true", type: String(raw.type || "active").toLowerCase(), effect: String(raw.effect || "single"), damage: Number(raw.damage) || 1, buffType: String(raw.buffType || ""), buffValue: Number(raw.buffValue) || 1, cd: Math.max(1, Number(raw.cooldown) || 8) };
          const group = skillsByTower.get(String(raw.towerId)) || []; group.push(skill); skillsByTower.set(String(raw.towerId), group);
        });
        const loaded = data.towers.map((raw) => {
          const rangeClass = ["melee", "mid", "long"].includes(String(raw.rangeClass).toLowerCase()) ? String(raw.rangeClass).toLowerCase() : "mid";
          const defaultRange = { melee: 100, mid: 200, long: 500 }[rangeClass];
          const defense = Number(raw.defense) || 0;
          return { id: String(raw.id), label: String(raw.name), element: String(raw.element), rangeClass, damage: Number(raw.damage) || 0, defense, maxHealth: Number(raw.health) || 100 + defense * 10, range: Number(raw.range) || defaultRange, rate: 1 / Math.max(.1, Number(raw.attackRate) || 1), cost: Number(raw.cost) || 0, skills: skillsByTower.get(String(raw.id)) || [] };
        });
        towers = loaded; renderTowerChoices(); document.querySelector("#status").textContent = `Đã tải ${towers.length} trụ và ${data.skills.length} kỹ năng từ Google Sheets.`;
      }
      delete window[callback]; script.remove();
    };
    script.onerror = () => { document.querySelector("#status").textContent = "Không tải được cấu hình Sheets; đang dùng dữ liệu mẫu."; delete window[callback]; script.remove(); };
    script.src = `${api}${api.includes("?") ? "&" : "?"}action=config&callback=${callback}`; document.body.append(script);
  }
  loadGameConfig();
  function setupTurnstile() {
    const siteKey = window.GAME_CONFIG?.TURNSTILE_SITE_KEY;
    if (!siteKey) return;
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true; script.defer = true;
    script.onload = () => {
      if (!window.turnstile) return;
      state.turnstileWidgetId = window.turnstile.render("#turnstile-widget", {
        sitekey: siteKey,
        callback: (token) => { state.turnstileToken = token; },
        "expired-callback": () => { state.turnstileToken = ""; },
        "error-callback": () => { state.turnstileToken = ""; }
      });
    };
    document.head.append(script);
  }
  setupTurnstile();
  document.querySelectorAll("[data-close]").forEach((button) => button.addEventListener("click", () => document.getElementById(button.dataset.close).close()));
  [buildDialog, towerDialog].forEach((dialog) => dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); }));

  function resize() { const rect = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2); canvas.width = rect.width * dpr; canvas.height = rect.height * dpr; ctx.setTransform(canvas.width / 900, 0, 0, canvas.height / 450, 0, 0); }
  new ResizeObserver(resize).observe(canvas); resize();
  canvas.addEventListener("pointerdown", (event) => {
    const rect = canvas.getBoundingClientRect(), x = (event.clientX - rect.left) / rect.width, y = (event.clientY - rect.top) / rect.height;
    const c = Math.floor(x * COLS), r = Math.floor(y * ROWS);
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return;
    const key = `${c},${r}`;
    if (pathKeys.has(key)) { document.querySelector("#status").textContent = "Không thể xây trụ trên đường quái."; return; }
    const cell = { key, c, r, x: (c + .5) / COLS, y: (r + .5) / ROWS };
    const placed = state.towers.find((t) => t.padKey === key);
    if (placed) { showTower(placed); return; }
    buildPad = cell;
    buildDialog.showModal();
  });
  function buildTower(spec) {
    if (state.gold < spec.cost) { buildDialog.close(); document.querySelector("#status").textContent = `Không đủ vàng để xây ${spec.label} (cần ${spec.cost}).`; return; }
    state.gold -= spec.cost;
    const tower = { ...spec, skills: spec.skills.map((skill) => ({ ...skill })), padKey: buildPad.key, x: buildPad.x, y: buildPad.y, health: spec.maxHealth, cooldown: 0, skillTimers: spec.skills.map(() => Math.random() * 2), buffs: {}, kills: 0 };
    state.towers.push(tower); buildDialog.close(); updateHud();
    document.querySelector("#status").textContent = `${tower.label} đã được xây.`;
  }
  function showTower(t) {
    document.querySelector("#detail-title").textContent = `${t.label} · hệ ${t.element}`;
    const stats = document.querySelector("#tower-stats");
    stats.replaceChildren();
    const rangeNames = { melee: "Cận chiến", mid: "Tầm trung", long: "Tầm xa" };
    [["Ngũ hành", t.element], ["Tầm trụ", rangeNames[t.rangeClass] || "Tầm trung"], ["Máu", `${Math.ceil(t.health)} / ${t.maxHealth}`], ["Tấn công", `${t.damage} sát thương`], ["Phòng thủ", `${t.defense} giáp`], ["Tầm đánh", `${t.range} đơn vị (${(t.range / 100).toFixed(1)} ô)`], ["Tốc độ đánh", `${(1 / t.rate).toFixed(2)} đòn/giây`], ["Giá xây", `${t.cost} vàng`], ["Hạ quái", String(t.kills)]].forEach(([label, value]) => {
      const item = document.createElement("div"); item.className = "stat-tile";
      const title = document.createElement("span"); title.textContent = label;
      const amount = document.createElement("strong"); amount.textContent = value;
      item.append(title, amount); stats.append(item);
    });
    const box = document.querySelector("#skill-controls"); box.replaceChildren();
    t.skills.forEach((skill, i) => {
      const row = document.createElement("label"); row.className = "skill-row";
      const name = document.createElement("span");
      const title = document.createElement("strong"); title.textContent = skill.name;
      const description = document.createElement("small"); description.textContent = `${skill.type} · ${skill.isDamage ? `gây sát thương ${skill.element}` : "buff"}`;
      name.append(title, description);
      const input = document.createElement("input"); input.type = "range"; input.min = "1"; input.max = "90"; input.step = "1"; input.value = String(skill.cd);
      const output = document.createElement("output"); output.textContent = `${skill.cd}s`;
      input.addEventListener("input", () => { skill.cd = Number(input.value); output.textContent = `${skill.cd}s`; });
      row.append(name, input, output); box.append(row);
    });
    towerDialog.showModal();
  }
  function updateHud() { document.querySelector("#gold").textContent = state.gold; document.querySelector("#lives").textContent = state.lives; document.querySelector("#wave").textContent = state.wave; document.querySelector("#map-number").textContent = state.map; }
  document.querySelector("#wave-button").addEventListener("click", () => { if (state.running) return; state.wave++; state.running = true; state.spawned = 0; state.total = 7 + state.wave * 3; state.spawn = 0; updateHud(); document.querySelector("#wave-button").textContent = "Wave đang chạy…"; });
  document.querySelector("#new-map-button").addEventListener("click", () => {
    buildDialog.close(); towerDialog.close(); state.map++; state.gold = 300; state.lives = 20; state.wave = 0; state.running = false; state.towers = []; state.enemies = []; state.shots = []; state.spawned = 0; state.total = 0;
    generateMap(); updateHud(); document.querySelector("#wave-button").textContent = "Bắt đầu wave"; document.querySelector("#status").textContent = "Màn mới đã tạo. Mọi ô không có đường quái đều xây được trụ.";
  });
  document.querySelector("#save-button").addEventListener("click", async () => {
    const api = window.GAME_CONFIG?.SHEETS_API_URL;
    if (!api) { document.querySelector("#status").textContent = "Hãy cấu hình Google Apps Script URL trong assets/js/config.js trước."; return; }
    if (!window.GAME_CONFIG?.TURNSTILE_SITE_KEY) { document.querySelector("#status").textContent = "Chưa bật chống spam: hãy cấu hình Turnstile site key trong assets/js/config.js."; return; }
    if (!state.turnstileToken) { document.querySelector("#status").textContent = "Hãy hoàn tất xác minh Cloudflare Turnstile trước khi lưu."; return; }
    const name = window.prompt("Tên người chơi:"); if (!name?.trim()) return;
    const body = new URLSearchParams({ action: "save", name: name.trim().slice(0, 40), score: String(state.wave), turnstileToken: state.turnstileToken });
    try {
      await fetch(api, { method: "POST", mode: "no-cors", body }); state.turnstileToken = "";
      if (window.turnstile && state.turnstileWidgetId !== null) window.turnstile.reset(state.turnstileWidgetId);
      document.querySelector("#status").textContent = `Đã gửi yêu cầu lưu wave ${state.wave}; máy chủ chỉ ghi sau khi xác minh thành công.`;
    }
    catch { document.querySelector("#status").textContent = "Không gửi được kỷ lục. Hãy kiểm tra kết nối."; }
  });

  function enemyDamage(attacker, defender) { if (relation[attacker] === defender) return 1.3; if (relation[defender] === attacker) return .75; return 1; }
  function distanceUnits(a, b) { return Math.hypot((a.x - b.x) * COLS, (a.y - b.y) * ROWS) * 100; }
  function spawnEnemy() { const el = elements[Math.floor(Math.random() * elements.length)], start = path[0]; state.enemies.push({ x: start.x, y: start.y, segment: 0, hp: 65 + state.wave * 15, max: 65 + state.wave * 15, speed: 45 + Math.random() * 10, attackCooldown: 0, element: el }); }
  function moveEnemy(e, dt) {
    let a = path[e.segment], b = path[e.segment + 1]; if (!b) return true;
    const dx = (b.x - a.x) * 900, dy = (b.y - a.y) * 450, dist = Math.hypot(dx, dy) || 1, step = e.speed * dt;
    e.x += dx / dist * step / 900; e.y += dy / dist * step / 450;
    if (Math.hypot((b.x - e.x) * 900, (b.y - e.y) * 450) < step + 1) { e.x = b.x; e.y = b.y; e.segment++; if (!path[e.segment + 1]) return true; }
    return false;
  }
  function update(dt) {
    if (state.running && !buildDialog.open && !towerDialog.open) {
      state.spawn -= dt;
      if (state.spawned < state.total && state.spawn <= 0) { spawnEnemy(); state.spawned++; state.spawn = .72; }
      state.towers.forEach((t) => {
        t.cooldown -= dt; t.skillTimers = t.skillTimers.map((v) => Math.max(0, v - dt));
        Object.entries(t.buffs).forEach(([key, buff]) => { buff.remaining -= dt; if (buff.remaining <= 0) delete t.buffs[key]; });
        t.skills.forEach((skill, i) => {
          if (t.skillTimers[i] > 0) return;
          const range = t.range * (t.buffs.rangeMultiplier?.value || 1);
          const nearby = state.enemies.filter((e) => !e.dead && distanceUnits(e, t) <= range);
          if (!skill.isDamage) {
            const key = skill.buffType || "damageMultiplier";
            t.buffs[key] = { value: skill.buffValue || 1.2, remaining: 5 };
            t.skillTimers[i] = skill.cd;
            return;
          }
          const area = skill.effect === "area" || skill.type === "talisman";
          const victims = area ? nearby.filter((e) => distanceUnits(e, t) <= range * .7) : nearby.slice(0, 1);
          if (!victims.length) return;
          victims.forEach((enemy) => {
            enemy.hp -= t.damage * skill.damage * enemyDamage(skill.element || t.element, enemy.element);
            if (enemy.hp <= 0) { enemy.dead = true; state.gold += 12; t.kills++; }
          });
          t.skillTimers[i] = skill.cd;
        });
        if (t.cooldown <= 0) {
          const range = t.range * (t.buffs.rangeMultiplier?.value || 1);
          const target = state.enemies.filter((e) => distanceUnits(e, t) <= range).sort((a,b) => b.segment - a.segment || b.x - a.x)[0];
          if (target) { const multiplier = enemyDamage(t.element, target.element) * (t.buffs.damageMultiplier?.value || 1); target.hp -= t.damage * multiplier; t.cooldown = t.rate / (t.buffs.attackSpeedMultiplier?.value || 1); state.shots.push({x:t.x,y:t.y,tx:target.x,ty:target.y,color:colors[t.element],time:.13}); if (target.hp <= 0) { target.dead = true; t.kills++; state.gold += 12; } }
        }
      });
      state.enemies = state.enemies.filter((e) => {
        if (e.dead) return false;
        const target = state.towers.filter((t) => t.health > 0 && distanceUnits(e, t) <= 100).sort((a, b) => distanceUnits(e, a) - distanceUnits(e, b))[0];
        if (target) {
          e.attackCooldown -= dt;
          if (e.attackCooldown <= 0) { target.health = Math.max(0, target.health - Math.max(2, 10 - target.defense * .1)); e.attackCooldown = 1; }
          if (target.health <= 0) { state.towers = state.towers.filter((t) => t !== target); document.querySelector("#status").textContent = `${target.label} đã bị quái phá hủy.`; }
          return true;
        }
        if (moveEnemy(e,dt)){state.lives--; updateHud(); return false;}
        return true;
      });
      if (state.spawned >= state.total && state.enemies.length === 0) { state.running = false; state.gold += 50; document.querySelector("#wave-button").textContent = "Bắt đầu wave"; document.querySelector("#status").textContent = `Vượt wave ${state.wave}! +50 vàng.`; updateHud(); }
    }
    state.shots = state.shots.filter((s) => (s.time -= dt) > 0);
  }
  function draw() {
    ctx.clearRect(0,0,900,450); ctx.fillStyle="#13251f"; ctx.fillRect(0,0,900,450);
    ctx.strokeStyle="#ffffff0d"; ctx.lineWidth=1; for(let x=0;x<=900;x+=CELL){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,450);ctx.stroke();} for(let y=0;y<=450;y+=CELL){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(900,y);ctx.stroke();}
    ctx.beginPath(); path.forEach((p,i)=>{const x=p.x*900,y=p.y*450;i?ctx.lineTo(x,y):ctx.moveTo(x,y)}); ctx.strokeStyle="#7b6744"; ctx.lineWidth=40; ctx.lineCap="square";ctx.lineJoin="round";ctx.stroke();ctx.strokeStyle="#d7bf82";ctx.lineWidth=2;ctx.setLineDash([9,13]);ctx.stroke();ctx.setLineDash([]);
    ctx.fillStyle="#f7e5ae";ctx.font="bold 11px sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText("VÀO",path[0].x*900,path[0].y*450);const end=path[path.length-1];ctx.fillText("RA",end.x*900,end.y*450);
    state.towers.forEach((t)=>{
      const x=t.x*900,y=t.y*450,w=46,h=5,barY=y-38,nameY=y-25,ratio=Math.max(0,t.health/t.maxHealth);
      ctx.fillStyle="#080d16";ctx.fillRect(x-w/2-1,barY-1,w+2,h+2);ctx.fillStyle="#344052";ctx.fillRect(x-w/2,barY,w,h);
      ctx.fillStyle=ratio>.55?"#68dc8b":ratio>.25?"#f2cb58":"#ff6e70";ctx.fillRect(x-w/2,barY,w*ratio,h);
      ctx.fillStyle="#f4f6fb";ctx.font="bold 10px sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(t.label,x,nameY,72);
      ctx.beginPath();ctx.arc(x,y,17,0,Math.PI*2);ctx.fillStyle=colors[t.element];ctx.fill();ctx.strokeStyle="#111827";ctx.lineWidth=4;ctx.stroke();ctx.fillStyle="#172033";ctx.font="bold 12px sans-serif";ctx.fillText(t.element[0],x,y);
    });
    state.enemies.forEach((e)=>{const x=e.x*900,y=e.y*450;ctx.beginPath();ctx.arc(x,y,12,0,Math.PI*2);ctx.fillStyle=colors[e.element];ctx.fill();ctx.fillStyle="#071019";ctx.fillRect(x-14,y-21,28,4);ctx.fillStyle="#76ed9b";ctx.fillRect(x-14,y-21,28*Math.max(0,e.hp/e.max),4);});
    state.shots.forEach((s)=>{ctx.beginPath();ctx.moveTo(s.x*900,s.y*450);ctx.lineTo(s.tx*900,s.ty*450);ctx.strokeStyle=s.color;ctx.lineWidth=3;ctx.stroke();});
  }
  function frame(now) { const dt=Math.min((now-state.last)/1000,.05);state.last=now;update(dt);draw();requestAnimationFrame(frame); }
  requestAnimationFrame(frame);
})();

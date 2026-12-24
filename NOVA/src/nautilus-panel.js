function startNautilusPanel(root, live, layout, session) {
  "use strict";
  const node = id => root.getElementById(id);
  const keys = new Map(layout.keys.map(key => [key.id, key]));
  const shortcuts = {copy:"复制", paste:"粘贴", undo:"撤销", mute:"静音", play:"播放 / 暂停", disabled:"禁用"};
  const names = {LCtrl:"左 Ctrl", RCtrl:"右 Ctrl", LAlt:"左 Alt", RAlt:"右 Alt", LShift:"左 Shift",
    RShift:"右 Shift", Space:"空格", KPNum:"Num Lock"};
  const label = id => shortcuts[id] || names[id] || (id.startsWith("KP") ? "小键盘 " + keys.get(id).label : keys.get(id).label);
  const modes = {usb:"有线", bluetooth:"蓝牙"};
  const storageKey = "nova.laoxue980.drafts/2";
  const allowed = id => (keys.has(id) && id !== "Fn") || Object.hasOwn(shortcuts, id);
  const state = {mode:"usb", maps:{usb:{}, bluetooth:{}}, selected:"Esc", picking:false, simulating:false};
  const buttons = new Map();
  const target = node("target");
  let previewed;

  function restoreProfiles() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (!saved || typeof saved.maps !== "object" || saved.maps === null) return;
      for (const mode of Object.keys(modes)) {
        state.maps[mode] = Object.fromEntries(Object.entries(saved.maps[mode] || {}).filter(([source, value]) =>
          keys.has(source) && source !== "Fn" && allowed(value) && source !== value));
      }
    } catch { }
  }

  function saveProfiles() {
    try {
      localStorage.setItem(storageKey, JSON.stringify({maps:state.maps}));
      node("saved").textContent = "已保存到本机";
    } catch { node("saved").textContent = "仅在本次打开期间保存"; }
  }

  const mapping = () => state.maps[state.mode];
  const mappedTo = id => mapping()[id] || id;

  function render() {
    const id = state.selected;
    const changed = mappedTo(id) !== id;
    const locked = id === "Fn" || state.simulating;
    node("from-label").textContent = label(id);
    node("to-label").textContent = id === "Fn" ? "板载功能键" : label(mappedTo(id));
    target.value = id === "Fn" ? "" : mappedTo(id);
    target.disabled = locked;
    node("restore").disabled = !changed || locked;
    node("pick").disabled = locked;
    node("pick").setAttribute("aria-pressed", String(state.picking));
    node("pick").textContent = state.picking ? "取消选择" : "在键盘上选";
    node("simulate").setAttribute("aria-pressed", String(state.simulating));
    node("simulate").innerHTML = '<svg viewBox="0 0 24 24" class="ui-icon" focusable="false" aria-hidden="true"><path d="M2 12h5l3-8 4 16 3-8h5"/></svg>' + (state.simulating ? "结束模拟" : "模拟按键");
    board.classList.toggle("picking",state.picking);
    node("map-count").textContent = Object.keys(mapping()).length + " 个已改";
    for (const button of root.querySelectorAll("[data-assign]")) {
      button.disabled = locked;
      button.setAttribute("aria-pressed", String(mappedTo(id) === button.dataset.assign));
    }
    node("editing-mode").textContent = modes[state.mode] + "方案";
    for (const button of root.querySelectorAll("[data-mode]"))
      button.setAttribute("aria-pressed", String(button.dataset.mode === state.mode));
    for (const [key, button] of buttons) {
      const assigned = mappedTo(key);
      const title = label(key) + (assigned === key ? "" : " → " + label(assigned));
      button.title = title;
      button.setAttribute("aria-label", title);
      button.setAttribute("aria-pressed", String(key === id && !state.picking && !state.simulating));
      button.classList.toggle("mapped", assigned !== key);
      button.classList.toggle("previewed", key === previewed);
    }
  }

  function note(title, detail) {
    node("preview-state").textContent = title;
    node("preview-hint").textContent = detail;
  }

  function assign(id) {
    if (!allowed(id) || state.selected === "Fn" || state.simulating) return;
    if (id === state.selected) delete mapping()[state.selected];
    else mapping()[state.selected] = id;
    state.picking = false;
    saveProfiles();
    render();
    note("已更新" + modes[state.mode] + "方案", label(state.selected) + " → " + label(id));
  }

  function pickKey(id) {
    if (state.simulating) {
      previewed = id;
      note(label(id) + " → " + label(mappedTo(id)), "本次模拟来自屏幕键帽。");
    } else if (state.picking) {
      if (id !== "Fn") assign(id);
      else note("请选择普通按键", "Fn 由键盘固件管理。");
    } else {
      state.selected = id;
      previewed = null;
      note(label(id), id === "Fn" ? "Fn 由键盘固件管理。" : "在右侧选择映射方式。");
    }
    render();
  }

  function group(name, values) {
    const result = document.createElement("optgroup");
    result.label = name;
    for (const id of values) result.append(new Option(label(id), id));
    return result;
  }

  restoreProfiles();
  const board = node("board");
  // The visible face is separate from the skirt. Keep the full key as the hit area.
  const shiftLegends = Object.fromEntries(Array.from("\x601234567890-=[]\\;',./",
    (v,i)=>[v,'~!@#$%^&*()_+{}|:"<>?'[i]]));
  const altNum = {KP0:"Ins","KP.":"Del",KP1:"End",KP2:"↓",KP3:"PgDn",KP4:"←",KP6:"→",KP7:"Home",KP8:"↑",KP9:"PgUp"};
  const drawCap = (key,button)=>{
    const id=key.id, face=document.createElement("span");
    face.className="face";
    face.setAttribute("aria-hidden","true");
    const letter=(s,c="legend")=>{
      const g=document.createElement("span");
      g.className=c; g.textContent=s; face.append(g);
    };
    if (/^[A-Z]$/.test(id)) button.classList.add("alpha");
    if (id in shiftLegends) {
      button.classList.add("dual");letter(key.label);letter(shiftLegends[id],"alternate");
    } else if (id in altNum) {
      button.classList.add("number");letter(key.label);letter(altNum[id],"alternate");
    } else if (id==="Win") {
      letter("","flag");
    } else if(id==="Space"){
      letter("","space-line");
    } else if (["Up","Down","Left","Right"].includes(id)){
      button.classList.add("arrow");letter(key.label);
    } else if (id==="Backspace"){
      letter("←","glyph");letter(key.label);
    } else if (id==="Enter"){
      letter("↵","glyph");letter(key.label);
    } else if (id==="LShift" || id==="RShift"){
      letter("⇧","glyph");letter(key.label);
    } else if (id==="Tab"){
      letter("↹","glyph");letter(key.label);
    } else letter(key.label);
    if(["F","J","KP5"].includes(id))button.classList.add("homing");
    if (key.h>20)button.classList.add("tall");
    if (id==="KPEnter")button.classList.add("pad-enter");
    button.append(face);
  };
  // The three lenses share the centre of the gap between the two rows of the keypad.
  const del=keys.get("Del"), end=keys.get("PgDn"), num=keys.get("KPNum");
  const lamps=document.createElement("span");
  lamps.className="indicators";
  lamps.setAttribute("aria-hidden","true");
  lamps.style.left=(del.x+end.x+end.w)/2+"%";
  lamps.style.top=(del.y+del.h+num.y)/2+"%";
  lamps.innerHTML="<i></i><i></i><i></i>";
  board.append(lamps);
  const zoom = node("zoom-keys");
  zoom.onclick = () => {
    const on = board.parentElement.classList.toggle("magnified");
    zoom.setAttribute("aria-pressed", String(on));
    zoom.querySelector("span").textContent = on ? "完整键盘" : "放大键盘";
    if (on) {
      const selected = buttons.get(state.selected);
      board.parentElement.scrollLeft = selected.offsetLeft - board.parentElement.clientWidth / 2;
    } else board.parentElement.scrollLeft = 0;
  };
  board.style.aspectRatio = layout.ratio;
  for (const key of layout.keys) {
    const button = document.createElement("button");
    button.className = "key";
    button.type = "button";
    button.dataset.key = key.id;
    button.dataset.tone = key.tone;
    if (key.label.length >= 5) button.dataset.long = "";
    Object.assign(button.style, {left:key.x+"%", top:key.y+"%", width:key.w+"%", height:key.h+"%"});
    drawCap(key,button);
    button.onclick = () => pickKey(key.id);
    buttons.set(key.id, button);
    board.append(button);
  }
  target.append(group("键盘按键", [...keys.keys()].filter(id => id !== "Fn")),
    group("快捷操作", Object.keys(shortcuts)));
  target.onchange = () => assign(target.value);
  node("restore").onclick = () => assign(state.selected);
  node("pick").onclick = () => {
    state.picking = !state.picking;
    note(state.picking ? "选择目标键帽" : label(state.selected), state.picking ? "点击一个普通按键完成映射。" : "在右侧选择映射方式。");
    render();
  };
  node("simulate").onclick = () => {
    state.simulating = !state.simulating;
    state.picking = false;
    previewed = null;
    note(state.simulating ? "点击屏幕键帽进行模拟" : label(state.selected),
      state.simulating ? "这里会显示当前方案的目标动作。" : "在右侧选择映射方式。");
    render();
  };
  for (const button of root.querySelectorAll("[data-assign]")) button.onclick = () => assign(button.dataset.assign);
  function selectMode(mode) {
    if (state.mode === mode) return;
    if (dialog.open) dialog.close("cancel");
    state.mode = mode;
    state.picking = false;
    previewed = null;
    render();
    showConnectionDetail();
    note(modes[mode] + "方案", state.simulating ? "点击屏幕键帽进行模拟。" : "点击键帽继续编辑。");
  }
  for (const button of root.querySelectorAll("[data-mode]"))
    button.onclick = () => selectMode(button.dataset.mode);
  const dialog = node("reset-dialog");
  node("reset").onclick = () => {
    dialog.returnValue = "";
    dialog.showModal();
  };
  dialog.onclose = () => {
    if (dialog.returnValue !== "reset") return;
    state.maps[state.mode] = {};
    state.picking = false;
    previewed = null;
    saveProfiles();
    render();
    note("已重置" + modes[state.mode] + "方案", "当前方案已恢复默认映射。");
  };
  node("export").onclick = () => {
    const config = {schemaVersion:"nova.laoxue980-local-profile/1", device:"320F:5043",
      profile:modes[state.mode], transport:state.mode, mappings:mapping(), mode:"preview"};
    const url = URL.createObjectURL(new Blob([JSON.stringify(config, null, 2)], {type:"application/json"}));
    const link = document.createElement("a");
    link.href = url;
    link.download = "老薛980-" + modes[state.mode] + ".json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  render();

  const battery = root.querySelector(".battery-card");
  const usbLabels = {connected:"已连接", "not-present":"未连接", "not-ready":"设备未就绪",
    ambiguous:"多把设备", unavailable:"检测不可用"};
  const bluetoothLabels = {connected:"已连接", "no-level":"已连接", "not-connected":"未连接",
    ambiguous:"多把设备", unavailable:"检测不可用"};
  let pending = false;
  let connections;
  let detectedChannel;

  function showConnectionDetail() {
    if (!connections) return;
    const connected = connections[state.mode];
    node("connection-detail").textContent = connected
      ? state.mode === "usb" ? "已识别 320F:5043" : detectedChannel
        ? "已识别 Ble Keyboard-" + detectedChannel : "已识别蓝牙键盘"
      : "等待" + modes[state.mode] + "连接";
  }

  function detectConnection(snapshot) {
    const next = {
      usb:snapshot.usb === "connected",
      bluetooth:snapshot.bluetooth === "connected" || snapshot.bluetooth === "no-level"
    };
    const known = Object.keys(modes);
    const arrivals = known.filter(mode => next[mode] && (!connections || !connections[mode]));
    const selectedDisconnected = connections && connections[state.mode] && !next[state.mode];
    const nextMode = arrivals.includes("bluetooth") ? "bluetooth" :
      arrivals[0] || (selectedDisconnected && known.find(mode => next[mode]));
    connections = next;
    detectedChannel = [1,2,3].includes(snapshot.channel) ? snapshot.channel : null;
    if (nextMode) selectMode(nextMode);
    for (const button of root.querySelectorAll("[data-mode]"))
      button.dataset.connected = String(next[button.dataset.mode]);
    showConnectionDetail();
  }

  function renderStatus(snapshot) {
    const usb = snapshot.usb, bt = snapshot.bluetooth;
    const level = bt === "connected" && Number.isInteger(snapshot.level) && snapshot.level >= 0 && snapshot.level <= 100
      ? snapshot.level : null;
    node("usb-status").textContent = usbLabels[usb] || "未知";
    node("bluetooth-status").textContent = bluetoothLabels[bt] || "未知";
    detectConnection(snapshot);
    node("battery-value").textContent = level === null ? "—" : level + "%";
    node("battery-source").textContent = level === null ? "" :
      snapshot.source === "gatt" ? "蓝牙电池服务" : "Windows 缓存";
    const checked = new Date(snapshot.checkedAt);
    node("battery-detail").textContent = level !== null
      ? "读取时间 " + checked.toLocaleTimeString("zh-CN", {hour12:false})
      : bt === "no-level" ? "键盘未上报电量"
      : bt === "ambiguous" ? "无法区分多把蓝牙键盘"
      : bt === "unavailable" ? "蓝牙查询暂不可用"
      : usb === "connected" ? "仅 USB 连接时无电量数据" : "连接键盘蓝牙后查看";
    battery.dataset.battery = level === null ? "unknown" : level <= 20 ? "low" : "known";
    battery.style.setProperty("--fill", (level === null ? 0 : level) + "%");
  }

  async function refresh(manual = false) {
    if (pending || session.aborted) return;
    pending = true;
    node("refresh").disabled = true;
    try {
      const response = await fetch(manual ? "./nk980/status?refresh=1" : "./nk980/status",
        {cache:"no-store", signal:AbortSignal.any([session,AbortSignal.timeout(16000)])});
      if (!response.ok) throw new Error("Status unavailable");
      const status = await response.json();
      if (status.schemaVersion !== "laoxue980.status/1") throw new Error("Unexpected status");
      renderStatus(status);
    } catch {
      renderStatus({usb:"unavailable", bluetooth:"unavailable"});
      node("battery-detail").textContent = "未能读取本机连接状态";
    } finally {
      pending = false;
      node("refresh").disabled = false;
    }
  }

  if (!live) {
    const item = window.NOVAConnections.snapshot().find(d => d.id === 'nautilus-980');
    const preview = item?.transport || [];
    if (preview.length) selectMode(preview[preview.length - 1]);
    for (const mode of Object.keys(modes)) {
      node(mode + "-status").textContent = preview.includes(mode) ? "模拟连接" : "预览";
    }
    node("connection-detail").textContent = "离线预览";
    node("battery-detail").textContent = "在 Windows 联动版查看实机电量";
    node("refresh").disabled = true;
  } else {
    node("refresh").onclick = () => refresh(true);
    refresh();
    const timer = setInterval(() => { if (!document.hidden) refresh(); }, 5000);
    session.addEventListener("abort", () => clearInterval(timer), {once:true});
    document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); }, {signal:session});
  }
}

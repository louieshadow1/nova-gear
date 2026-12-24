// Fixed destinations bundled at build time. Never follow an address from a device pack.
const WebDrivers=(()=>{
  const catalog=Object.entries(NOVA.webDrivers)
  function start(){
    const mount=document.querySelector('#webDrivers')
    const hub=document.querySelector('#driverHub')
    const shortcut=document.querySelector('#deviceWeb')
    const desktop=navigator.userAgent.includes('NOVA-GEAR/')
    const glyph='<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.2"/><ellipse cx="12" cy="12" rx="4" ry="9.2"/><path d="M3 12h18"/></svg>'
    mount.innerHTML=glyph+'网页驱动'
    shortcut.innerHTML=glyph+'<span>网页驱动</span>'
    hub.innerHTML=`<header><div><div class="wd-eyebrow">NOVA GEAR　 /　MCHOSE</div><h2 id="driverTitle">迈从网页驱动</h2></div>
      <button type="button" id="wdClose" aria-label="关闭网页驱动面板">${icon('close')}</button></header>
      <div class="wd-pair">${catalog.map(([key,d])=>`
      <a class="wd-card" data-driver="${key}" href="${d.url}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer"
        aria-label="${d.name} ${d.label}，打开 ${d.app}">
        <img alt="" width="340" height="190" src="${NOVA.files['webdrivers/'+key+'.webp']}">
        <div class="wd-info"><small>${icon(d.type)}${d.label}</small><h3>${d.name}</h3><p>${d.features}</p>
        <div class="wd-action">打开 ${d.app}${icon(desktop?'arrow':'open')}</div>
        <div class="wd-site">${new URL(d.url).hostname}</div></div>
      </a>`).join('')}</div>
      <footer><div id="wdHint" role="status"></div>
      <p>使用 USB 数据线或 2.4G 接收器。进入驱动后点连接，只授权对应设备。写入前请核对型号。</p>
      <details><summary>找不到设备？</summary>
       <p>退出其他驱动，唤醒设备，尝试用数据线直连。部分接收器名称相同，无法确认时请取消。键盘网页版列出的硬件 ID 为 258A:010C、3554:FA09，其他批次可能无法识别。</p>
       <p>网页设置由第三方驱动管理。NOVA 本地预设不会自动同步到设备。</p></details></footer>`
    const hint=hub.querySelector('#wdHint')
    function refresh(){
      const offline=navigator.onLine===false
      const missing=!window.isSecureContext||!navigator.hid
      hint.classList.toggle('wd-warn',offline||missing)
      hint.textContent=offline?'当前离线，请联网后打开网页驱动。':missing?'当前环境不支持 WebHID，请使用桌面版或桌面 Chrome、Edge。':
        desktop?'选择设备，在 NOVA 内打开在线驱动。':'选择设备，在新的浏览器标签页打开在线驱动。'
    }
    function open(){
      refresh()
      hub.showModal()
      hub.scrollTop=0
    }
    mount.onclick=open
    hub.querySelector('#wdClose').onclick=()=>hub.close()
    hub.addEventListener('click',event=>{
      if(event.target.closest('.wd-card')){hub.close();return}
      if(event.target!==hub)return
      const r=hub.getBoundingClientRect()
      if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)hub.close()
    })
    window.addEventListener('online',refresh)
    window.addEventListener('offline',refresh)
    // A nested driver dialog must not dispatch shortcuts to the lab or the wall.
    hub.addEventListener('keydown',event=>event.stopPropagation())
  }
  function select(p){
    const button=document.querySelector('#deviceWeb')
    const item=catalog.find(([,d])=>p.template===d.type&&d.ids.includes(p.id.replace(/^show:/,'')))
    button.hidden=!item
    button.removeAttribute('href')
    if(item){
      button.href=item[1].url
      button.title='打开 '+item[1].app+' · '+item[1].name
      button.setAttribute('aria-label',button.title)
    }
  }
  return {start,select}
})()

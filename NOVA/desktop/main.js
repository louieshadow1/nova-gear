'use strict'
const { app, BrowserWindow, WebContentsView, Menu, ipcMain, dialog, session }=require('electron')
const path=require('node:path')
const fs=require('node:fs')
const {spawn}=require('node:child_process')
const {secureDriver}=require('./policy')
const drivers=require('./drivers.json')
const {pathToFileURL}=require('node:url')
const home=path.dirname(process.execPath)
const profile=path.join(home,'本机数据')
fs.mkdirSync(profile,{recursive:true})
app.setPath('userData',profile)
app.setPath('sessionData',profile)
app.enableSandbox()
const header=54
const tabs=path.join(__dirname,'tabs.html')
const preferences={sandbox:true,nodeIntegration:false,contextIsolation:true,webSecurity:true,allowRunningInsecureContent:false,webviewTag:false,devTools:false}
const views=new Map()
let win, child, wallURL, active='wall',closing=false,generation=0
const trusted=sender=>win&&!win.isDestroyed()&&sender===win.webContents.mainFrame&&sender.url===pathToFileURL(tabs).href
const valid=key=>key==='wall'||Object.hasOwn(drivers,key)
function render(focusBar=false) {
  if(!win||win.isDestroyed()||closing)return
  const [width,height]=win.getContentSize()
  const selected=views.get(active)
  for(const [key,tab] of views) {
    const visible=key===active&&tab.ready&&!tab.error
    tab.view.setVisible(visible)
    // Windows can report a zero-sized client area while minimized.
    if (visible&&width>0&&height>header)tab.view.setBounds({x:0,y:header,width,height:height-header})
  }
  const wall=active==='wall'
  win.webContents.send('tabs:state',{key:active,title:wall?'外设墙':drivers[active].app,
    host:wall?'本地':new URL(drivers[active].url).host,focusBar:focusBar===true,
    open:[...views].filter(([,t])=>t.ready&&!t.error).map(([k])=>k),error:selected?.error||''})
}
function focusTab(){
  const tab=views.get(active)
  if(tab?.ready&&!tab.error&&!tab.view.webContents.isDestroyed()) tab.view.webContents.focus()
}
function load(key,tab) {
  if(tab.opening&&!tab.error)return
  const id=++tab.epoch
  const wc=tab.view.webContents
  tab.ready=false;tab.error='';tab.opening=true;tab.navigating=false;tab.committed=false
  render()
  const dest=key==='wall'?wallURL:drivers[key].url
  const current=()=>tab.epoch===id&&views.get(key)===tab&&!wc.isDestroyed()&&!closing
  const fail=slow=>{
    if(!current()||tab.ready)return
    tab.error=key==='wall'?'请退出后重新启动 NOVA GEAR。':slow?'网络响应较慢，可等待加载完成或点重试。':'当前无法打开驱动，请检查网络后重试。'
    render()
  }
  const timer=setTimeout(()=>fail(true),35000)
  // Single-page applications can change the URL before loadURL settles.
  // An HTTP commit and DOM readiness are sufficient, never a Chromium error document.
  const ready=()=>{
    if(!current()||tab.ready)return
    tab.ready=true;tab.error=''
    render()
    if(key===active&&!tab.holdBar)focusTab()
  }
  tab.accept=ready
  wc.loadURL(dest).then(ready,()=>fail(false)).finally(()=>{
    clearTimeout(timer)
    if(current())tab.opening=false
  })
}
function confirmEnd(action,targets) {
  const names=targets.filter(k=>k!=='wall'&&views.get(k)?.granted).map(k=>drivers[k].name)
  if(!names.length)return true
  return dialog.showMessageBoxSync(win,{type:'warning',title:'NOVA GEAR · 请确认写入已完成',
    message:'已授权 '+names.join('、')+'，确认要'+action+'吗？',
    detail:'NOVA 无法判断网站是否正在写入设备。若仍在保存，请先取消，等网页提示完成后再操作。中途断开可能导致配置不完整。',
    buttons:['取消','已完成，'+action],defaultId:0,cancelId:0,noLink:true})===1
}
function driverAction(action,key) {
  if(closing||key==='wall'||key!==active||!views.has(key))return
  const tab=views.get(key)
  if(action==='reload'&&(!tab.opening||tab.error)&&confirmEnd('重新载入',[key]))load(key,tab)
  if(action==='release'&&confirmEnd('关闭驱动',[key])){drop(key);show('wall')}
}
function shortcuts(wc) {
  wc.on('before-input-event',(event,input)=>{
    if(input.type!=='keyDown'||input.isAutoRepeat||input.isComposing||input.alt||input.shift||input.meta||closing||!wallURL)return
    const tab=views.get(active)
    if(!tab||(wc!==win.webContents&&wc!==tab.view.webContents))return
    if(!input.control&&input.key==='F6'){
      event.preventDefault()
      if(wc===win.webContents&&tab.ready&&!tab.error){tab.holdBar=false;focusTab()}
      else {tab.holdBar=true;win.webContents.focus();render(true)}
    }
    if(!input.control)return
    const dest={Digit1:'wall',Digit2:'a7',Digit3:'k99'}[input.code]
    if(dest){event.preventDefault();show(dest)}
    if(input.code==='KeyW'&&active!=='wall'){event.preventDefault();driverAction('release',active)}
  })
}
function make(key) {
  const local=key==='wall'
  const partition=local?'persist:nova-wall':'nova-'+key+'-'+(++generation)
  const ctx=session.fromPartition(partition)
  const view=new WebContentsView({webPreferences:{...preferences,session:ctx,backgroundThrottling:!local}})
  view.setBackgroundColor('#171a1d')
  view.setVisible(false)
  const wc=view.webContents
  const tab={view,ready:false,error:'',epoch:0,granted:false,holdBar:false}
  shortcuts(wc)
  views.set(key,tab)
  win.contentView.addChildView(view)
  if(local){
    // NOVA keeps its private server URL and original CSP. Only these two new-tab requests have handlers.
    wc.setUserAgent(wc.getUserAgent()+' NOVA-GEAR/1.0')
    wc.on('will-navigate',(e,url)=>{if(url.split('#')[0]!==wallURL)e.preventDefault()})
    wc.setWindowOpenHandler(({url})=>{
      const pair=Object.entries(drivers).find(([,spec])=>spec.url===url)
      if(active==='wall'&&pair&&wc.getURL().split('#')[0]===wallURL)show(pair[0])
      return {action:'deny'}
    })
    ctx.setPermissionRequestHandler((_wc,_p,cb)=>cb(false))
    ctx.on('will-download',(e,item)=>{
      if (!item.getURL().startsWith('blob:'+new URL(wallURL).origin+'/'))e.preventDefault()
    })
  } else {
    secureDriver({key,spec:drivers[key],contents:wc,
      canPrompt:()=>active===key&&views.get(key)===tab&&!closing&&win.isFocused()&&tab.ready&&!tab.error,
      onGrant:()=>{tab.granted=true},ask:options=>dialog.showMessageBox(win,options)})
  }
  // Navigations initiated inside the loaded site have no loadURL promise.
  wc.on('did-navigate',(e,url,code)=>{
    if(code>=200&&code<400&&new URL(url).origin===new URL(local?wallURL:drivers[key].url).origin)tab.committed=true
  })
  wc.on('dom-ready',()=>{
    if(tab.committed&&!wc.mainFrame.url.startsWith('chrome-error:'))tab.accept?.()
  })
  wc.on('did-start-navigation',e=>{
    if(!tab.opening&&e.isMainFrame&&!e.isSameDocument)tab.navigating=true
  })
  wc.on('did-finish-load',()=>{tab.navigating=false})
  wc.on('did-fail-load',(_e,code,_desc,_url,isMainFrame)=>{
    if(!tab.opening&&tab.navigating&&isMainFrame&&code!==-3&&views.get(key)===tab){
      tab.navigating=false
      tab.ready=false
      tab.error=local?'本地页面未载入，请重启 NOVA GEAR。':'当前无法打开驱动，请检查网络后重试。'
      render()
    }
  })
  wc.on('render-process-gone',()=>{
    if(views.get(key)!==tab)return
    tab.epoch++;tab.opening=false
    tab.ready=false;tab.error=local?'外设墙已停止，请重新启动应用。':'页面已停止，请重新载入。'
    render()
  })
  load(key,tab)
}
function show(key) {
  if(!valid(key)||!wallURL||closing)return
  active=key
  if(!views.has(key))make(key)
  views.get(key).holdBar=false
  render()
  focusTab()
}
function drop(key) {
  const tab=views.get(key)
  if(!tab)return
  views.delete(key)
  win.contentView.removeChildView(tab.view)
  const wc=tab.view.webContents
  if(!wc.isDestroyed()) {
    const ctx=wc.session
    wc.close({waitForBeforeUnload:false})
    if(key!=='wall') {
      ctx.removeAllListeners('select-hid-device')
      ctx.setPermissionCheckHandler(null)
      ctx.setPermissionRequestHandler(null)
      ctx.webRequest.onBeforeRequest(null)
      ctx.closeAllConnections().catch(()=>{})
      ctx.clearStorageData().catch(()=>{})
    }
  }
}
function wallService(){
  const exe=path.join(__dirname,'NOVA-设备联动.exe')
  return new Promise((resolve,reject)=>{
    child=spawn(exe,['--nova-app'],{cwd:__dirname,stdio:['pipe','pipe','pipe'],windowsHide:true})
    const timer=setTimeout(()=>reject(Error('startup')),18000)
    let buf=''
    child.stdin.on('error',()=>{})
    child.stdout.on('data',data=>{
      buf+=data.toString()
      if(buf.length>128){reject(Error('address'));return}
      if(!buf.includes('\n'))return
      clearTimeout(timer)
      if(!/^http:\/\/127\.0\.0\.1:48773\/[a-f0-9]{32}\/$/.test(buf.trim()))reject(Error('address'))
      else resolve(buf.trim())
    })
    child.on('error',()=>{clearTimeout(timer);reject(Error('start'))})
    child.once('exit',()=>{
      clearTimeout(timer)
      if(!wallURL){reject(Error('exit'));return}
      const t=views.get('wall')
      if(!closing&&t){t.error='本机联动程序已退出，请重启 NOVA GEAR。';render()}
    })
  })
}
async function run(){
  Menu.setApplicationMenu(null)
  const opts={title:'NOVA GEAR',width:1460,height:930,minWidth:840,minHeight:610,backgroundColor:'#15191c',
    show:false,autoHideMenuBar:true,webPreferences:{...preferences,preload:path.join(__dirname,'preload.js')}}
  if(fs.existsSync(path.join(__dirname,'nova.png')))opts.icon=path.join(__dirname,'nova.png')
  win=new BrowserWindow(opts)
  shortcuts(win.webContents)
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
  win.webContents.on('will-navigate',e=>e.preventDefault())
  win.on('resize',render)
  win.on('restore',()=>{render();setImmediate(render)})
  win.on('close',e=>{
    if(!closing&&!confirmEnd('退出 NOVA',[...views.keys()])){e.preventDefault();return}
    closing=true
    for(const key of [...views.keys()])drop(key)
    child?.stdin.end()
  })
  win.on('closed',()=>app.quit())
  ipcMain.on('tabs:click',(event,action,key)=>{
    if(!trusted(event.senderFrame)||!valid(key)||!wallURL||closing)return
    if(action==='show')show(key)
    else driverAction(action,key)
  })
  await win.loadFile(tabs)
  win.show()
  wallURL=await wallService()
  show('wall')
}
if(!app.requestSingleInstanceLock()){app.quit()}else{
  app.on('second-instance',()=>{if(win&&!win.isDestroyed()){if(win.isMinimized())win.restore();win.focus()}})
  app.whenReady().then(run).catch(()=>{
    if(!closing)dialog.showErrorBox('NOVA GEAR','无法启动本地外设墙。请检查程序是否解压完整，以及 48773 端口是否被占用。')
    app.quit()
  })
}

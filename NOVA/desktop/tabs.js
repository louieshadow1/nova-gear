'use strict'
const get = s => document.querySelector(s)
let active='wall'
for(const b of document.querySelectorAll('[data-key]')) b.onclick=()=>window.novaTabs.send('show',b.dataset.key)
get('#release').onclick=()=>window.novaTabs.send('release',active)
get('#back').onclick=()=>window.novaTabs.send('show','wall')
get('#retry').onclick=get('#reload').onclick=()=>window.novaTabs.send('reload',active)
window.novaTabs.onState(s=>{
  active=s.key
  document.title='NOVA GEAR · '+s.title
  for(const b of document.querySelectorAll('[data-key]')){
    b.classList.toggle('loaded',s.open.includes(b.dataset.key))
    b.setAttribute('aria-pressed',String(active===b.dataset.key))
  }
  get('#domain').textContent=s.host
  if(s.focusBar)get('[data-key="'+active+'"]').focus()
  get('#reload').hidden=get('#release').hidden=active==='wall'
  get('#ops').hidden=!s.error||active==='wall'
  get('h1').textContent=(s.error?'无法载入':'正在载入')+s.title
  get('p').textContent=s.error|| (active==='wall'?'':'首次加载需要联网。设备授权将单独询问。')
})

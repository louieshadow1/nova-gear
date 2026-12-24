// Keep the controller and its local profiles independent of the pegboard and 3D viewer.
const NautilusDriver=(()=>{
  let active=null
  function enter(work,live){
    if(active?.work===work)return
    leave()
    const panel=work.querySelector('#nk-console')
    const root=panel.shadowRoot||panel.attachShadow({mode:'open'})
    const {html,css,layout}=NOVA.nautilus
    const session=new AbortController()
    root.innerHTML='<style>'+css+'</style>'+html
    active={work,panel,root,session}
    work.classList.add('nk-active')
    work.querySelector('.model').inert=true
    panel.hidden=false
    startNautilusPanel(root,live,layout,session.signal)
  }
  function leave(){
    if(!active)return
    const {work,panel,root,session}=active
    active=null
    session.abort()
    root.querySelector('dialog[open]')?.close('cancel')
    root.replaceChildren()
    panel.hidden=true
    work.querySelector('.model').inert=false
    work.classList.remove('nk-active')
  }
  return {enter,leave,confirming:()=>!!active?.root.querySelector('dialog[open]')}
})()

// Local category illustrations for records without photos. All shapes are
// fixed. No model, filename or user-supplied text is inserted into the SVG.
function cardArt(kind,desk=false) {
  const alloy='url(#alloy)',dark='url(#carbon)',edge='url(#edge)',led='#64f1d7',amber='#ffad4d'
  const rect=(x,y,w,h,r,fill=alloy)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`
  const dot=(x,y,r,fill)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`
  const path=(d,fill,stroke='none',width=1)=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`
  const line=(d,c,w)=>path(d,'none',c,w)
  const repeat=(n,render)=>Array.from({length:n},(_,i)=>render(i)).join('')
  const lens=(x,y,r)=>dot(x,y,r,alloy)+dot(x,y,r*.9,dark)+dot(x,y,r*.66,'#111c31')+
    dot(x,y,r*.5,'url(#lens)')+dot(x-r*.13,y-r*.18,r*.13,'#a6cdfa')
  const ear=x=>`<g transform="translate(${x} 103) rotate(${x<120?-14:14})">`+
    rect(-17,-31,34,62,13,dark)+rect(-14,-26,28,52,11,alloy)+rect(-10,-23,20,46,9,edge)+
    rect(x<120?8:-20,-30,12,60,6,dark)+rect(-5,9,10,3,1.5,led)+'</g>'
  const designs={
    mouse:()=>rect(80,18,80,128,39,dark)+rect(80,14,80,126,39,alloy)+
      line('M80 68Q120 80 160 68M120 15V74','#1c314b',2)+rect(111,34,18,42,9,dark)+rect(115,37,10,25,5,edge)+
      repeat(5,i=>rect(116,40+i*4,8,1,0,'#1c2940'))+dot(120,68,2,amber)+rect(110,115,20,3,1.5,led),
    keyboard:()=>rect(11,36,218,94,12,dark)+rect(11,30,218,93,12,alloy)+rect(17,36,206,81,8,dark)+
      repeat(4,j=>repeat(12,i=>rect(22+i*16.45,41+j*15,14,12,3,!i&&!j?amber:i===11||!i?edge:alloy)))+
      rect(22,101,30,11,3,edge)+rect(55,101,112,11,3,alloy)+rect(170,101,14,11,3,edge)+rect(187,101,30,11,3,led),
    headset:()=>line('M47 98V79C47 -8 193 -8 193 79V98','#243348',14)+
      line('M47 98V76C47 -8 193 -8 193 76V98',alloy,11)+line('M65 37C90 10 150 10 175 37',dark,12)+
      line('M74 31C101 14 139 14 166 31','#596d84',3)+ear(51)+ear(189),
    pad:()=>rect(16,30,208,108,15,dark)+rect(16,24,208,109,15,led)+rect(16,23,208,107,15,edge)+
      rect(19,26,202,101,13,dark)+path('M28 122L111 29H135L52 122Z','#38465e')+
      path('M61 122L144 29H158L75 122Z','#425572')+rect(188,107,20,4,2,amber),
    monitor:()=>rect(108,101,24,32,3,edge)+rect(80,127,80,8,4,alloy)+
      rect(18,18,204,94,10,alloy)+rect(18,15,204,94,10,dark)+rect(24,21,192,80,5,'url(#screen)')+
      path('M24 86Q75 34 118 70T216 46V101H24Z','#81e2ee')+
      path('M24 62Q80 123 137 68T216 61V101H24Z','#3c7dde')+
      path('M24 90Q69 74 112 90T216 69V101H24Z','#24375f')+dot(206,105,1.6,led),
    speaker:()=>repeat(2,i=>{
      const x=74+i*92
      return rect(x-38,18,76,128,10,dark)+rect(x-38,13,76,127,10,alloy)+rect(x-33,18,66,117,7,dark)+
        dot(x,43,15,edge)+dot(x,43,11,'#142039')+dot(x,43,6,alloy)+dot(x,96,29,edge)+dot(x,96,26,dark)+
        dot(x,96,22,'#16243d')+dot(x,96,12,alloy)+dot(x+24,26,2,i?amber:led)
    }),
    mic:()=>rect(113,100,14,38,3,edge)+rect(84,132,72,10,5,alloy)+line('M82 63V77a38 38 0 0 0 76 0V63',alloy,8)+
      rect(92,13,56,91,27,dark)+rect(92,11,56,85,27,alloy)+rect(96,15,48,52,22,dark)+
      repeat(7,i=>rect(104,22+i*6,32,2,1,edge))+dot(120,81,6,dark)+dot(120,81,3,led),
    gamepad:()=>{
      const d='M63 31Q104 39 120 37Q148 38 177 31C216 26 239 139 214 137C190 140 170 104 159 99H81C60 110 43 145 24 136C1 123 24 25 63 31Z'
      return '<g transform="translate(0 5)">'+path(d,dark)+'</g>'+path(d,alloy)+
        dot(60,66,23,edge)+line('M48 66H72M60 54V78','#12213a',9)+
        dot(181,53,6,amber)+dot(167,67,6,'#516985')+dot(195,67,6,'#5176f1')+dot(181,81,6,led)+
        repeat(2,i=>dot(93+54*i,88,15,dark)+dot(93+54*i,88,11,edge)+dot(93+54*i,88,8,'#35435b'))+
        rect(109,48,22,6,3,dark)+rect(112,49,16,3,1.5,led)
    },
    webcam:()=>rect(99,92,42,36,5,edge)+rect(74,123,92,10,5,alloy)+rect(31,40,178,72,26,dark)+
      rect(31,34,178,72,26,alloy)+rect(37,40,166,60,22,dark)+lens(120,70,36)+dot(170,69,4,led)+
      repeat(3,i=>dot(57+7*i,70,1.8,'#b6c5d7')),
    tablet:()=>rect(20,23,200,119,11,dark)+rect(20,17,200,118,11,alloy)+rect(25,22,190,108,9,dark)+
      rect(53,30,152,92,5,'#465574')+rect(57,34,144,84,3,'#213049')+
      repeat(5,i=>rect(32,36+i*17,13,12,4,i?edge:amber))+
      '<g transform="translate(166 78) rotate(37)">'+rect(-6,-65,12,117,6,alloy)+rect(-6,12,12,38,4,dark)+
      rect(-6,3,12,4,1,led)+path('M-6 48H6L0 65Z',edge)+'</g>',
    hub:()=>line('M47 84H29Q13 84 13 67V38',dark,8)+rect(7,18,12,24,4,alloy)+rect(9,12,8,9,2,edge)+
      rect(35,55,193,68,13,dark)+rect(35,41,193,62,13,alloy)+rect(45,56,173,34,7,dark)+
      repeat(3,i=>rect(55+i*43,65,33,16,3,edge)+rect(58+i*43,69,27,5,1,'#569bff'))+
      rect(183,68,24,10,5,alloy)+rect(185,70,20,6,3,'#243553')+rect(116,111,30,3,2,led),
    other:()=>rect(63,24,114,114,25,dark)+rect(63,17,114,114,25,alloy)+rect(69,23,102,102,20,dark)+
      dot(120,74,41,led)+dot(120,73,40,edge)+dot(120,73,33,alloy)+rect(118,44,4,14,2,amber)
  }
  const shapes=Object.hasOwn(designs,kind)?designs[kind]():designs.other()
  const grad=(id,...colors)=>`<linearGradient id="${id}" x2="28%" y2="100%">`+
    colors.map((c,i)=>`<stop offset="${i/(colors.length-1)}" stop-color="${c}"/>`).join('')+'</linearGradient>'
  const frame=desk&&kind==='mouse'?'78 12 84 136':desk&&kind==='keyboard'?'10 29 220 102':'0 0 240 160'
  const [,,w,h]=frame.split(' ')
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="'+w*2+'" height="'+h*2+'" viewBox="'+frame+'"><defs>'+
    grad('alloy','#ffffff','#eaf2ff','#a6b8d3','#eef4ff')+
    grad('carbon','#3a4b6a','#101b32')+grad('edge','#859ab8','#425779')+
    grad('lens','#416bb7','#06132b','#2695ab')+grad('screen','#1533aa','#51abf3')+
    '</defs>'+shapes+'</svg>')
}

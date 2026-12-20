import{b as i,c as p}from"./chunk-N5X3JKND.js";var d={clamp:{n:1,name:"Mobile-goal clamp",role:"Prototyped and built",text:"I prototyped and built the mobile-goal clamp.",at:[512,168]},drive:{n:2,name:"Drivetrain",role:"Built with a teammate",text:"Built the drivetrain with a teammate. The team tested six versions, cutting friction each time.",at:[300,228]},lexan:{n:3,name:"Lexan parts",role:"Cut and fitted",text:"Cut and fitted the Lexan parts: the funnels, side pieces and the high-stake funnel.",at:[70,214]},basket:{n:4,name:"Intake basket",role:"Helped design",text:"Helped design the intake basket, including its one-way door flaps.",at:[214,92]},lift:{n:5,name:"Double-reverse four-bar",role:"Worked on",text:"Worked on the double-reverse four-bar adjustments.",at:[466,118]},track:{n:6,name:"Tracking wheels",role:"Worked on",text:"Worked on the tracking wheels.",at:[236,326]}},k={name:"16868C \u201CRushdown\u201D, High Stakes 2024-25",role:"Builder",text:"My main build, with team 16868C of Checkmate Robotics in Markham. Tap a numbered part to see what I did on it."},L=`
<svg viewBox="40 56 590 290" role="img" aria-label="Side-view schematic of the High Stakes robot">
  <line x1="16" x2="624" y1="304" y2="304" stroke="rgba(255,255,255,.14)"/>
  <g class="ghost" stroke="rgba(255,255,255,.22)" stroke-dasharray="4 4" fill="none">
    <path d="M520 300 L540 272 L590 272 L610 300 Z"/><line x1="565" x2="565" y1="272" y2="182"/>
  </g>
  <text x="566" y="174" text-anchor="middle" fill="#9a94a0" font-size="11">mobile goal</text>
  <g data-k="drive">
    <rect x="118" y="240" width="364" height="24" rx="3"/>
    <circle cx="165" cy="276" r="27"/><circle cx="300" cy="276" r="27"/><circle cx="435" cy="276" r="27"/>
    <circle cx="165" cy="276" r="7" class="hub"/><circle cx="300" cy="276" r="7" class="hub"/><circle cx="435" cy="276" r="7" class="hub"/>
  </g>
  <g data-k="track">
    <line x1="236" x2="236" y1="264" y2="292"/><circle cx="236" cy="294" r="9"/>
    <line x1="362" x2="362" y1="264" y2="292"/><circle cx="362" cy="294" r="9"/>
  </g>
  <g data-k="lift">
    <rect x="370" y="196" width="14" height="44"/>
    <line x1="377" y1="226" x2="452" y2="186"/><line x1="377" y1="204" x2="452" y2="164"/>
    <line x1="452" y1="186" x2="386" y2="136"/><line x1="452" y1="164" x2="386" y2="114"/>
    <circle cx="452" cy="186" r="3"/><circle cx="452" cy="164" r="3"/><circle cx="377" cy="226" r="3"/><circle cx="377" cy="204" r="3"/>
    <rect x="356" y="104" width="64" height="10" rx="2"/>
  </g>
  <g data-k="basket">
    <rect x="196" y="102" width="84" height="50" rx="3"/>
    <line x1="196" y1="116" x2="186" y2="136" class="flap"/><line x1="196" y1="132" x2="186" y2="152" class="flap"/>
    <path d="M110 296 L262 152 M128 300 L280 156" fill="none"/>
    <circle cx="140" cy="268" r="3" class="hub"/><circle cx="170" cy="240" r="3" class="hub"/><circle cx="200" cy="212" r="3" class="hub"/><circle cx="230" cy="184" r="3" class="hub"/>
  </g>
  <g data-k="lexan" class="lexan">
    <path d="M58 232 L118 256 L118 300 L84 300 Z"/>
    <path d="M140 240 L292 240 L262 196 L160 206 Z"/>
    <path d="M346 104 L430 104 L444 70 L332 70 Z"/>
  </g>
  <g data-k="clamp">
    <rect x="482" y="188" width="12" height="84" rx="2"/>
    <rect x="440" y="196" width="42" height="9" rx="2"/>
    <path d="M494 214 L532 214 L546 236 L528 238 L520 226 L494 226 Z"/>
  </g>
</svg>`;function v(b){let m=p(b,{title:"Interactive \xB7 what I built on 16868C",hint:"Tap a numbered part",foot:"Schematic for orientation, not the robot\u2019s real geometry."}),l=i("div",{class:"viz-stage viz-robot",style:"min-height:0;display:grid;place-items:center;padding:12px"});l.innerHTML=L;let c=l.firstElementChild,f="http://www.w3.org/2000/svg",x=i("h5"),h=i("span",{class:"viz-pill"}),y=i("p"),g=i("div",{class:"viz-parts",role:"group","aria-label":"Subsystems"});m.append(l,i("div",{class:"viz-side"},h,x,y,g));let n=null,s={},u={};for(let[t,a]of Object.entries(d)){let e=document.createElementNS(f,"g");e.setAttribute("class","viz-hot"),e.setAttribute("tabindex","0"),e.setAttribute("role","button"),e.setAttribute("aria-label",a.name),e.innerHTML=`<circle class="ring" cx="${a.at[0]}" cy="${a.at[1]}" r="13"/><text x="${a.at[0]}" y="${a.at[1]+4}" text-anchor="middle" font-size="12" font-weight="600">${a.n}</text>`,e.addEventListener("click",()=>r(n===t?null:t)),e.addEventListener("keydown",o=>{(o.key==="Enter"||o.key===" ")&&(o.preventDefault(),r(n===t?null:t))}),c.append(e),u[t]=e,c.querySelector(`[data-k="${t}"]`).addEventListener("click",()=>r(t)),s[t]=i("button",{type:"button","aria-pressed":"false",onclick:()=>r(n===t?null:t)},i("b",{text:String(a.n),style:"color:var(--soft);font-weight:600"}),a.name),g.append(s[t])}function r(t){n=t;let a=t?d[t]:k;x.textContent=a.name,h.textContent=a.role,y.textContent=a.text;for(let e of Object.keys(d))c.querySelector(`[data-k="${e}"]`).classList.toggle("on",e===t),c.querySelector(`[data-k="${e}"]`).classList.toggle("dim",!!t&&e!==t),u[e].classList.toggle("on",e===t),s[e].setAttribute("aria-pressed",String(e===t))}r(null)}export{v as default};

import{At as e,B as t,Bt as n,G as r,K as i,L as a,Lt as o,M as s,Mt as c,R as l,St as u,V as d,bt as f,dt as p,en as m,it as h,lt as g,mt as _,nn as v,ot as ee,q as y,t as b,tn as x,tt as S,yt as C,z as w}from"./client-BEiZIFW6.js";import{$t as T,A as E,C as D,H as O,N as k,P as A,Qt as j,U as M,W as N,_t as P,b as F,dt as I,g as L,h as R,ht as te,in as z,j as B,k as V,ln as H,mn as ne,mt as U,nn as W,p as re,pn as G,tn as ie,un as K,w as q,y as J,yt as Y}from"./motion-BBb5TEae.js";import{m as X,r as ae}from"./event-C7kjqQ5b.js";import{a as oe}from"./misc-ILuaUA1n.js";import{o as se,t as ce}from"./Select-LsyfaCmd.js";import{t as le}from"./use-compitable-BlExxemR.js";import{t as ue}from"./FormItem-38vCu7b_.js";import{t as de}from"./Input-B8HLAwBE.js";import{n as fe,t as pe}from"./DrawerContent-BXjd8u0g.js";import{t as me}from"./Skeleton-DJVtBOEp.js";import{t as he}from"./inbox-B2dzYurC.js";import{t as ge}from"./lock-B2NlFJzI.js";import{t as _e}from"./plus-CL2xC6Qr.js";import{t as ve}from"./send-Dpfa7X1g.js";import{b as Z}from"./endpoints-BXn7SENT.js";import{c as ye,l as be}from"./index-BplgSBYU.js";import{s as xe,y as Se}from"./format-BT3OarCB.js";import{t as Ce}from"./EmptyState-BnmKFLrM.js";import{t as we}from"./PageHeader-BziNDA5g.js";import{c as Te,d as Ee,m as De,n as Oe,o as ke,p as Ae,u as je}from"./page-motion-BPEc2Ira.js";import{r as Me,t as Ne}from"./dist-DdCb4cXU.js";var Pe=y({name:`SlotMachineNumber`,props:{clsPrefix:{type:String,required:!0},value:{type:[Number,String],required:!0},oldOriginalNumber:{type:Number,default:void 0},newOriginalNumber:{type:Number,default:void 0}},setup(e){let t=c(null),n=c(e.value),r=c(e.value),i=c(`up`),s=c(!1),u=a(()=>s.value?`${e.clsPrefix}-base-slot-machine-current-number--${i.value}-scroll`:null),f=a(()=>s.value?`${e.clsPrefix}-base-slot-machine-old-number--${i.value}-scroll`:null);C(o(e,`value`),(e,t)=>{n.value=t,r.value=e,S(p)});function p(){let t=e.newOriginalNumber,n=e.oldOriginalNumber;n!==void 0&&t!==void 0&&(t>n?m(`up`):n>t&&m(`down`))}function m(e){i.value=e,s.value=!1,S(()=>{t.value?.offsetWidth,s.value=!0})}return()=>{let{clsPrefix:i}=e;return g(),d(`span`,{ref:t,class:I(`${i}-base-slot-machine-number`)},[n.value===null?U(()=>null):(g(),d(`span`,{key:0,class:I([`${i}-base-slot-machine-old-number ${i}-base-slot-machine-old-number--top`,f.value])},[U(()=>n.value)],2)),l(`span`,{class:I([`${i}-base-slot-machine-current-number`,u.value])},[l(`span`,{ref:`numberWrapper`,class:I([`${i}-base-slot-machine-current-number__inner`,typeof e.value!=`number`&&`${i}-base-slot-machine-current-number__inner--not-number`])},[U(()=>r.value)],2)],2),n.value===null?U(()=>null):(g(),d(`span`,{key:2,class:I([`${i}-base-slot-machine-old-number ${i}-base-slot-machine-old-number--bottom`,f.value])},[U(()=>n.value)],2))],2)}}}),{cubicBezierEaseOut:Q}=P;function Fe({duration:e=`.2s`}={}){return[j(`&.fade-up-width-expand-transition-leave-active`,{transition:`
 opacity ${e} ${Q},
 max-width ${e} ${Q},
 transform ${e} ${Q}
 `}),j(`&.fade-up-width-expand-transition-enter-active`,{transition:`
 opacity ${e} ${Q},
 max-width ${e} ${Q},
 transform ${e} ${Q}
 `}),j(`&.fade-up-width-expand-transition-enter-to`,{opacity:1,transform:`translateX(0) translateY(0)`}),j(`&.fade-up-width-expand-transition-enter-from`,{maxWidth:`0 !important`,opacity:0,transform:`translateY(60%)`}),j(`&.fade-up-width-expand-transition-leave-from`,{opacity:1,transform:`translateY(0)`}),j(`&.fade-up-width-expand-transition-leave-to`,{maxWidth:`0 !important`,opacity:0,transform:`translateY(60%)`})]}var Ie=j([j(`@keyframes n-base-slot-machine-fade-up-in`,`
 from {
 transform: translateY(60%);
 opacity: 0;
 }
 to {
 transform: translateY(0);
 opacity: 1;
 }
 `),j(`@keyframes n-base-slot-machine-fade-down-in`,`
 from {
 transform: translateY(-60%);
 opacity: 0;
 }
 to {
 transform: translateY(0);
 opacity: 1;
 }
 `),j(`@keyframes n-base-slot-machine-fade-up-out`,`
 from {
 transform: translateY(0%);
 opacity: 1;
 }
 to {
 transform: translateY(-60%);
 opacity: 0;
 }
 `),j(`@keyframes n-base-slot-machine-fade-down-out`,`
 from {
 transform: translateY(0%);
 opacity: 1;
 }
 to {
 transform: translateY(60%);
 opacity: 0;
 }
 `),T(`base-slot-machine`,`
 overflow: hidden;
 white-space: nowrap;
 display: inline-block;
 height: 18px;
 line-height: 18px;
 `,[T(`base-slot-machine-number`,`
 display: inline-block;
 position: relative;
 height: 18px;
 width: .6em;
 max-width: .6em;
 `,[Fe({duration:`.2s`}),F({duration:`.2s`,delay:`0s`}),T(`base-slot-machine-old-number`,`
 display: inline-block;
 opacity: 0;
 position: absolute;
 left: 0;
 right: 0;
 `,[W(`top`,{transform:`translateY(-100%)`}),W(`bottom`,{transform:`translateY(100%)`}),W(`down-scroll`,{animation:`n-base-slot-machine-fade-down-out .2s cubic-bezier(0, 0, .2, 1)`,animationIterationCount:1}),W(`up-scroll`,{animation:`n-base-slot-machine-fade-up-out .2s cubic-bezier(0, 0, .2, 1)`,animationIterationCount:1})]),T(`base-slot-machine-current-number`,`
 display: inline-block;
 position: absolute;
 left: 0;
 top: 0;
 bottom: 0;
 right: 0;
 opacity: 1;
 transform: translateY(0);
 width: .6em;
 `,[W(`down-scroll`,{animation:`n-base-slot-machine-fade-down-in .2s cubic-bezier(0, 0, .2, 1)`,animationIterationCount:1}),W(`up-scroll`,{animation:`n-base-slot-machine-fade-up-in .2s cubic-bezier(0, 0, .2, 1)`,animationIterationCount:1}),ie(`inner`,`
 display: inline-block;
 position: absolute;
 right: 0;
 top: 0;
 width: .6em;
 `,[W(`not-number`,`
 right: unset;
 left: 0;
 `)])])])])]),Le=y({name:`BaseSlotMachine`,props:{clsPrefix:{type:String,required:!0},value:{type:[Number,String],default:0},max:{type:Number,default:void 0},appeared:{type:Boolean,required:!0}},setup(e){te(`-base-slot-machine`,Ie,o(e,`clsPrefix`));let t=c(),n=c(),r=a(()=>{if(typeof e.value==`string`)return[];if(e.value<1)return[0];let t=[],n=e.value;for(e.max!==void 0&&(n=Math.min(e.max,n));n>=1;)t.push(n%10),n/=10,n=Math.floor(n);return t.reverse(),t});return C(o(e,`value`),(e,r)=>{typeof e==`string`?(n.value=void 0,t.value=void 0):typeof r==`string`?(n.value=e,t.value=void 0):(n.value=e,t.value=r)}),()=>{let{value:a,clsPrefix:o}=e;return typeof a==`number`?(g(),d(`span`,{key:1,class:I(`${o}-base-slot-machine`)},[i(K,{name:`fade-up-width-expand-transition`,tag:`span`},{default:()=>r.value.map((e,i)=>(g(),w(Pe,{clsPrefix:o,key:r.value.length-i-1,oldOriginalNumber:t.value,newOriginalNumber:n.value,value:e},null,8,[`clsPrefix`,`oldOriginalNumber`,`newOriginalNumber`,`value`])))},1024),i(V,{key:`+`,width:!0},{default:()=>e.max!==void 0&&e.max<a?(g(),w(Pe,{key:2,clsPrefix:o,value:`+`},null,8,[`clsPrefix`])):null},1024)],2)):(g(),d(`span`,{key:3,class:I(`${o}-base-slot-machine`)},[U(()=>a)],2))}}});function Re(e){let{errorColor:t,infoColor:n,successColor:r,warningColor:i,fontFamily:a}=e;return{color:t,colorInfo:n,colorSuccess:r,colorError:t,colorWarning:i,fontSize:`12px`,fontFamily:a}}var ze={name:`Badge`,common:N,self:Re},Be=j([j(`@keyframes badge-wave-spread`,{from:{boxShadow:`0 0 0.5px 0px var(--n-ripple-color)`,opacity:.6},to:{boxShadow:`0 0 0.5px 4.5px var(--n-ripple-color)`,opacity:0}}),T(`badge`,`
 display: inline-flex;
 position: relative;
 vertical-align: middle;
 font-family: var(--n-font-family);
 `,[W(`as-is`,[T(`badge-sup`,{position:`static`,transform:`translateX(0)`},[ae({transformOrigin:`left bottom`,originalTransform:`translateX(0)`})])]),W(`dot`,[T(`badge-sup`,`
 height: 8px;
 width: 8px;
 padding: 0;
 min-width: 8px;
 left: 100%;
 bottom: calc(100% - 4px);
 `,[j(`::before`,`border-radius: 4px;`)])]),T(`badge-sup`,`
 background: var(--n-color);
 transition:
 background-color .3s var(--n-bezier),
 color .3s var(--n-bezier);
 color: #FFF;
 position: absolute;
 height: 18px;
 line-height: 18px;
 border-radius: 9px;
 padding: 0 6px;
 text-align: center;
 font-size: var(--n-font-size);
 transform: translateX(-50%);
 left: 100%;
 bottom: calc(100% - 9px);
 font-variant-numeric: tabular-nums;
 z-index: 2;
 display: flex;
 align-items: center;
 `,[ae({transformOrigin:`left bottom`,originalTransform:`translateX(-50%)`}),T(`base-wave`,{zIndex:1,animationDuration:`2s`,animationIterationCount:`infinite`,animationDelay:`1s`,animationTimingFunction:`var(--n-ripple-bezier)`,animationName:`badge-wave-spread`}),j(`&::before`,`
 opacity: 0;
 transform: scale(1);
 border-radius: 9px;
 content: "";
 position: absolute;
 left: 0;
 right: 0;
 top: 0;
 bottom: 0;
 `)])])]),Ve=[`title`],He={...O.props,value:[String,Number],max:Number,dot:Boolean,type:{type:String,default:`default`},show:{type:Boolean,default:!0},showZero:Boolean,processing:Boolean,color:String,offset:Array},Ue=y({name:`Badge`,props:He,setup(e,{slots:t}){let{mergedClsPrefixRef:n,inlineThemeDisabled:r,mergedRtlRef:i}=Y(e),o=O(`Badge`,`-badge`,Be,ze,e,n),s=c(!1),l=()=>{s.value=!0},u=()=>{s.value=!1},d=a(()=>e.show&&(e.dot||e.value!==void 0&&!(!e.showZero&&Number(e.value)<=0)||!k(t.value)));ee(()=>{d.value&&(s.value=!0)});let f=B(`Badge`,i,n),p=a(()=>{let{type:t,color:n}=e,{common:{cubicBezierEaseInOut:r,cubicBezierEaseOut:i},self:{[z(`color`,t)]:a,fontFamily:s,fontSize:c}}=o.value;return{"--n-font-size":c,"--n-font-family":s,"--n-color":n||a,"--n-ripple-color":n||a,"--n-bezier":r,"--n-ripple-bezier":i}}),m=r?M(`badge`,a(()=>{let t=``,{type:n,color:r}=e;return n&&(t+=n[0]),r&&(t+=E(r)),t}),p,e):void 0,h=a(()=>{let{offset:t}=e;if(!t)return;let[n,r]=t,i=typeof n==`number`?`${n}px`:n,a=typeof r==`number`?`${r}px`:r;return{transform:`translate(calc(${f?.value?`50%`:`-50%`} + ${i}), ${a})`}});return{rtlEnabled:f,mergedClsPrefix:n,appeared:s,showBadge:d,handleAfterEnter:l,handleAfterLeave:u,cssVars:r?void 0:p,themeClass:m?.themeClass,onRender:m?.onRender,offsetStyle:h}},render(){let{mergedClsPrefix:e,onRender:t,themeClass:n,$slots:r}=this;t?.();let i=r.default?.();return g(),d(`div`,{class:I([`${e}-badge`,this.rtlEnabled&&`${e}-badge--rtl`,n,{[`${e}-badge--dot`]:this.dot,[`${e}-badge--as-is`]:!i}]),style:x(this.cssVars)},[U(()=>i),(g(),w(H,{name:`fade-in-scale-up-transition`,onAfterEnter:this.handleAfterEnter,onAfterLeave:this.handleAfterLeave},{default:()=>this.showBadge?(g(),d(`sup`,{key:1,class:I(`${e}-badge-sup`),title:se(this.value),style:x(this.offsetStyle)},[U(()=>A(r.value,()=>[this.dot?null:(g(),w(Le,{key:2,clsPrefix:e,appeared:this.appeared,max:this.max,value:this.value},null,8,[`clsPrefix`,`appeared`,`max`,`value`]))])),this.processing?(g(),w(J,{key:0,clsPrefix:e},null,8,[`clsPrefix`])):U(()=>null)],14,Ve)):null},1032,[`onAfterEnter`,`onAfterLeave`]))],6)}});function We(e){let{opacityDisabled:t,heightTiny:n,heightSmall:r,heightMedium:i,heightLarge:a,heightHuge:o,primaryColor:s,fontSize:c}=e;return{fontSize:c,textColor:s,sizeTiny:n,sizeSmall:r,sizeMedium:i,sizeLarge:a,sizeHuge:o,color:s,opacitySpinning:t}}var Ge={name:`Spin`,common:N,self:We},Ke=j([j(`@keyframes spin-rotate`,`
 from {
 transform: rotate(0);
 }
 to {
 transform: rotate(360deg);
 }
 `),T(`spin-container`,`
 position: relative;
 `,[T(`spin-body`,`
 position: absolute;
 top: 50%;
 left: 50%;
 transform: translateX(-50%) translateY(-50%);
 `,[X()])]),T(`spin-body`,`
 display: inline-flex;
 align-items: center;
 justify-content: center;
 flex-direction: column;
 `),T(`spin`,`
 display: inline-flex;
 height: var(--n-size);
 width: var(--n-size);
 font-size: var(--n-size);
 color: var(--n-color);
 `,[W(`rotate`,`
 animation: spin-rotate 2s linear infinite;
 `)]),T(`spin-description`,`
 display: inline-block;
 font-size: var(--n-font-size);
 color: var(--n-text-color);
 transition: color .3s var(--n-bezier);
 margin-top: 8px;
 `),T(`spin-content`,`
 opacity: 1;
 transition: opacity .3s var(--n-bezier);
 pointer-events: all;
 `,[W(`spinning`,`
 user-select: none;
 -webkit-user-select: none;
 pointer-events: none;
 opacity: var(--n-opacity-spinning);
 `)])]),qe={small:20,medium:18,large:16},Je={...O.props,contentClass:String,contentStyle:[Object,String],description:String,size:{type:[String,Number],default:`medium`},show:{type:Boolean,default:!0},rotate:{type:Boolean,default:!0},spinning:{type:Boolean,validator:()=>!0,default:void 0},delay:Number,...q,strokeWidth:Number},Ye=y({name:`Spin`,props:Je,slots:Object,setup(e){let{mergedClsPrefixRef:t,inlineThemeDisabled:n}=Y(e),r=O(`Spin`,`-spin`,Ke,Ge,e,t),i=a(()=>{let{size:t}=e,{common:{cubicBezierEaseInOut:n},self:i}=r.value,{opacitySpinning:a,color:o,textColor:s}=i;return{"--n-bezier":n,"--n-opacity-spinning":a,"--n-size":typeof t==`number`?oe(t):i[z(`size`,t)],"--n-color":o,"--n-text-color":s}}),o=n?M(`spin`,a(()=>{let{size:t}=e;return typeof t==`number`?String(t):t[0]}),i,e):void 0,s=le(e,[`spinning`,`show`]),l=c(!1);return f(t=>{let n;if(s.value){let{delay:r}=e;if(r){n=window.setTimeout(()=>{l.value=!0},r),t(()=>{clearTimeout(n)});return}}l.value=s.value}),{mergedClsPrefix:t,active:l,mergedStrokeWidth:a(()=>{let{strokeWidth:t}=e;if(t!==void 0)return t;let{size:n}=e;return qe[typeof n==`number`?`medium`:n]}),cssVars:n?void 0:i,themeClass:o?.themeClass,onRender:o?.onRender}},render(){let{$slots:e,mergedClsPrefix:t,description:n}=this,r=e.icon&&this.rotate,a=(n||e.description)&&(g(),d(`div`,{class:I(`${t}-spin-description`)},[U(()=>n||e.description?.())],2)),o=e.icon?(g(),d(`div`,{key:1,class:I([`${t}-spin-body`,this.themeClass])},[l(`div`,{class:I([`${t}-spin`,r&&`${t}-spin--rotate`]),style:x(e.default?``:this.cssVars)},[U(()=>e.icon())],6),U(()=>a)],2)):(g(),d(`div`,{key:2,class:I([`${t}-spin-body`,this.themeClass])},[(g(),w(D,{clsPrefix:t,style:x(e.default?``:this.cssVars),stroke:this.stroke,"stroke-width":this.mergedStrokeWidth,radius:this.radius,scale:this.scale,class:I(`${t}-spin`)},null,8,[`clsPrefix`,`style`,`stroke`,`stroke-width`,`radius`,`scale`,`class`])),U(()=>a)],2));return this.onRender?.(),e.default?(g(),d(`div`,{key:3,class:I([`${t}-spin-container`,this.themeClass]),style:x(this.cssVars)},[l(`div`,{class:I([`${t}-spin-content`,this.active&&`${t}-spin-content--spinning`,this.contentClass]),style:x(this.contentStyle)},[U(()=>e.default?.())],6),i(H,{name:`fade-in-transition`},{default:()=>this.active?o:null},1024)],6)):o}}),Xe=R({name:`message-square-plus`,size:24,node:[[`path`,{d:`M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z`,key:`18887p`}],[`path`,{d:`M12 8v6`,key:`1ib9pf`}],[`path`,{d:`M9 11h6`,key:`1fldmi`}]]}),Ze=R({name:`rotate-ccw`,size:24,node:[[`path`,{d:`M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8`,key:`1357e3`}],[`path`,{d:`M3 3v5h5`,key:`1xhq8a`}]]}),Qe={class:`flex h-full flex-col`},$e={class:`flex items-start justify-between gap-3 border-b px-4 py-3`,style:{"border-color":`var(--border)`}},et={class:`min-w-0`},tt={class:`truncate font-heading text-base font-bold`},nt={class:`tech-label mt-1 text-ink-3 tech-label--cn text-xs`},rt=[`data-mine`],it={class:`max-w-[86%]`},at={class:`font-semibold`},ot={class:`tnum`},st={class:`border-t px-4 py-3`,style:{"border-color":`var(--border)`}},ct={class:`mt-2 flex items-center justify-between gap-3`},lt={class:`tnum text-2xs text-ink-3`},ut=3e3,$=8e3,dt=15e3,ft=y({__name:`TicketDetail`,props:{ticketId:{},staff:{type:Boolean},currentUserId:{}},emits:[`changed`],setup(e,{emit:o}){let f=e,y=o,T=ye(),E=c(null),D=c(!1),O=c(``),k=c(!1),A=c(null),j=c(0),M=c($),N=a(()=>E.value?.messages??[]),P=a(()=>E.value?.ticket??null),F=a(()=>P.value?.status===`closed`);function I(){return!window.matchMedia(`(prefers-reduced-motion: reduce)`).matches}async function R(e){await S();let t=A.value;t&&t.scrollTo({top:t.scrollHeight,behavior:e&&I()?`smooth`:`auto`})}function te(){let e=A.value;return!e||e.scrollHeight-e.scrollTop-e.clientHeight<80}let z=[],B=!1;function V(e,t){z.push({el:e,done:t}),!B&&(B=!0,queueMicrotask(()=>{B=!1;let e=z;z=[];let t=e.length>1;e.forEach((e,n)=>{let r=e.el.dataset.mine===`1`,i=t?De(n):0;ke(e.el,[{opacity:0,transform:r?`translate3d(14px, 0, 0)`:`translate3d(-14px, 0, 0)`},{opacity:1,transform:`none`}],{dur:`--motion-dur-rise`,durFallback:420,delay:i},e.done),!(r||t)&&Ee(e.el.querySelector(`[data-bubble]`),[{borderColor:`var(--accent-text)`,offset:0},{borderColor:`var(--accent-text)`,offset:.55}],{dur:`--motion-dur-line`,durFallback:520})})}))}async function H(){D.value=!0;try{E.value=await Z.detail(f.ticketId),j.value=E.value.last_id??0,y(`changed`)}catch(e){T.error(e instanceof b?e.message:`工单读取失败`)}finally{D.value=!1}}let U=!1;async function W(){if(!U&&E.value){U=!0;try{let e=await Z.messagesSince(f.ticketId,j.value);e.last_id>j.value&&(j.value=e.last_id);let t=new Set(N.value.map(e=>e.id)),n=e.messages.filter(e=>!t.has(e.id));if(n.length){let e=te();E.value.messages.push(...n),M.value=ut,e&&!O.value.trim()&&await R(!0),y(`changed`)}else M.value=M.value<$?$:Math.min(Math.round(M.value*1.6),dt);e.status&&E.value.ticket.status!==e.status&&(E.value.ticket.status=e.status,y(`changed`))}catch{M.value=dt}finally{U=!1}}}async function re(){let e=O.value.trim();if(e){k.value=!0;try{await Z.reply(f.ticketId,e),O.value=``,await H(),await R(!0),M.value=ut}catch(e){T.error(e instanceof b?e.message:`发送未完成 · 稍后重试`)}finally{k.value=!1}}}async function ie(){try{await Z.setStatus(f.ticketId,F.value?`open`:`closed`),T.success(F.value?`工单已重开`:`工单已关闭`),await H()}catch(e){T.error(e instanceof b?e.message:`工单状态未变更 · 稍后重试`)}}let q=Ne(),{pause:J,resume:Y}=Me(()=>void W(),M,{immediate:!1});return C(q,e=>{e===`visible`?(W(),Y()):J()}),ee(async()=>{await H(),q.value===`visible`&&Y(),await R(!1)}),C(()=>f.ticketId,async()=>{j.value=0,M.value=$,await H(),await R(!1),Y()}),h(J),(a,o)=>(g(),d(`div`,Qe,[l(`header`,$e,[l(`div`,et,[l(`h3`,tt,v(P.value?.subject??`读取中`),1),l(`p`,nt,[r(` 工单 `+v(e.ticketId)+` `,1),e.staff&&P.value?(g(),d(s,{key:0},[r(` · 提交人 `+v(P.value.owner_nickname),1)],64)):t(``,!0),P.value?(g(),d(s,{key:1},[r(` · `+v(n(xe)[P.value.status]),1)],64)):t(``,!0)])]),P.value?(g(),w(n(L),{key:0,size:`small`,quaternary:``,disabled:D.value,onClick:ie},{icon:u(()=>[(g(),w(_(F.value?n(Ze):n(ge)),{size:14}))]),default:u(()=>[r(` `+v(F.value?`重开`:`关闭`),1)]),_:1},8,[`disabled`])):t(``,!0)]),l(`div`,{ref_key:`scroller`,ref:A,class:`min-h-0 flex-1 overflow-y-auto px-4 py-3`},[i(n(Ye),{show:D.value&&!N.value.length},{default:u(()=>[i(K,{tag:`ul`,class:`flex list-none flex-col gap-3 p-0`,"move-class":`transition duration-[var(--motion-dur-base)] ease-out`,"enter-from-class":`opacity-0`,onEnter:V},{default:u(()=>[(g(!0),d(s,null,p(N.value,t=>(g(),d(`li`,{key:t.id,class:m([`flex`,t.sender_id===e.currentUserId?`justify-end`:`justify-start`]),"data-mine":t.sender_id===e.currentUserId?`1`:`0`},[l(`div`,it,[l(`div`,{class:m([`mb-1 flex items-center gap-2 text-xs text-ink-3`,t.sender_id===e.currentUserId?`justify-end`:``])},[l(`span`,at,v(t.sender_nickname??`（已注销）`),1),l(`span`,ot,v(t.create_time?.slice(5,16)??``),1)],2),l(`div`,{class:`border px-3 py-2 text-sm whitespace-pre-wrap break-words`,"data-bubble":``,style:x(t.sender_id===e.currentUserId?{backgroundColor:`var(--accent-tint-solid)`,borderColor:`var(--accent-text)`}:{backgroundColor:`var(--muted)`,borderColor:`var(--border)`})},v(t.body),5)])],10,rt))),128))]),_:1})]),_:1},8,[`show`])],512),l(`footer`,st,[i(n(de),{value:O.value,"onUpdate:value":o[0]||=e=>O.value=e,type:`textarea`,maxlength:1e3,autosize:{minRows:2,maxRows:5},placeholder:F.value?`工单已关闭 · 先重开再回复`:`写回复，Enter 发送`,disabled:F.value||k.value,onKeydown:G(ne(re,[`exact`,`prevent`]),[`enter`])},null,8,[`value`,`placeholder`,`disabled`,`onKeydown`]),l(`div`,ct,[l(`span`,lt,v(O.value.length)+` / 1000`,1),i(n(L),{type:`primary`,size:`small`,loading:k.value,disabled:F.value||!O.value.trim(),class:`!font-bold`,onClick:re},{icon:u(()=>[i(n(ve),{size:14})]),default:u(()=>[o[1]||=r(` 发送 `,-1)]),_:1},8,[`loading`,`disabled`])])])]))}}),pt={class:`grid gap-4 lg:grid-cols-[minmax(260px,340px)_1fr]`},mt={class:`panel overflow-hidden`},ht={key:`loading`,class:`flex flex-col gap-2 p-3`},gt={key:`error`,class:`grid place-items-center gap-3 py-12`},_t={key:`empty`,class:`grid place-items-center py-12`},vt=[`data-ticket`],yt=[`aria-current`,`onClick`],bt={class:`flex items-start justify-between gap-2`},xt={class:`min-w-0 flex-1 truncate text-sm font-semibold`},St={class:`mt-1 line-clamp-2 text-xs text-ink-3`},Ct={class:`tech-label mt-1.5 text-ink-3 tech-label--cn text-xs`},wt={class:`panel hidden min-h-[420px] overflow-hidden lg:block`},Tt={key:`empty`,class:`grid h-full place-items-center py-16`},Et={class:`h-[82vh]`},Dt={class:`flex justify-end gap-2`},Ot=y({__name:`TicketPanel`,props:{staff:{type:Boolean},currentUserId:{}},setup(o){let f=ye(),m=c([]),h=c(0),_=c(!0),y=c(`all`),T=c(null),E=c(!1),D=c(!1),O=c(!1),k=e({subject:``,body:``}),A=[{label:`全部`,value:`all`},{label:`进行中`,value:`open`},{label:`已关闭`,value:`closed`}],j=a(()=>m.value.find(e=>e.id===T.value)??null),M=0,N=c(!1),P=c(null),F=[{opacity:0,transform:`translate3d(-12px, 0, 0)`},{opacity:1,transform:`none`}];function I(e){return P.value?.querySelector(`li[data-ticket="${e}"]`)??null}function R(e,t=()=>{}){let n=e.length>1;e.forEach((e,r)=>{let i=Oe(e)+(n?De(r):0);ke(e,F,{dur:`--motion-dur-slow`,durFallback:240,delay:i},()=>t(e))})}function te(e){let t=e;t.matches(`ul`)&&z(Array.from(t.children,e=>e))}function z(e,t=()=>{}){re().then(()=>{S(()=>R(e,t))})}let B=[],V=!1;function ne(e,t){B.push({el:e,done:t}),!V&&(V=!0,queueMicrotask(()=>{V=!1;let e=B;B=[],z(e.map(e=>e.el),t=>e.find(e=>e.el===t)?.done())}))}function U(e,t){let n=e;n.style.overflow=`hidden`;let r=getComputedStyle(n).height;Te(n,[{opacity:1,transform:`none`,height:r},{opacity:0,transform:`translate3d(-8px, 0, 0)`,height:`0px`}],{dur:`--motion-dur-slow`,durFallback:240,ease:`--motion-ease-in-out`},t)}function W(e){let t=I(e);t&&Ae(t,je(`--motion-dur-slow`,240))}async function G(e=!1){let t=++M;e||(_.value=!0);let n=new Map(m.value.map(e=>[e.id,e.unread??0]));try{let e=await Z.list(y.value===`all`?void 0:y.value);if(t!==M)return;m.value=e.tickets,h.value=e.unread_total,N.value=!1,T.value&&!m.value.some(e=>e.id===T.value)&&(T.value=null),T.value===null&&m.value.length>0&&typeof window<`u`&&window.matchMedia(`(min-width: 1024px)`).matches&&(T.value=m.value[0].id);let r=e.tickets.filter(e=>(e.unread??0)>(n.get(e.id)??0));r.length&&S(()=>r.forEach(e=>W(e.id)))}catch(n){!e&&t===M&&f.error(n instanceof b?n.message:`工单读取失败`),N.value=!0}finally{t===M&&(_.value=!1)}}function ie(e){T.value=e.id,window.matchMedia(`(max-width: 1023px)`).matches&&(E.value=!0)}async function q(){if(!k.subject.trim()||!k.body.trim()){f.warning(`标题与描述为必填`);return}O.value=!0;try{let e=await Z.create(k.subject.trim(),k.body.trim());f.success(`工单已提交 · 待回复`),D.value=!1,k.subject=``,k.body=``,await G(),T.value=e.id}catch(e){f.error(e instanceof b?e.message:`提交未完成 · 稍后重试`)}finally{O.value=!1}}let J=Ne(),{pause:Y,resume:X}=Me(()=>void G(!0),3e4,{immediate:!1});return C(J,e=>e===`visible`?(X(),void G(!0)):Y()),C(y,()=>void G()),ee(async()=>{await G(),J.value===`visible`&&X()}),(e,a)=>(g(),d(`div`,{ref_key:`rootEl`,ref:P},[i(we,{heading:`md`,title:o.staff?`工单处理`:`问题反馈`,subtitle:o.staff?`学生提交的问题与需求 · 回复后对方收到未读提示`:`打印相关问题 · 在此留言给管理员`},{"title-append":u(()=>[h.value?(g(),w(n(Ue),{key:0,value:h.value,type:`warning`,class:`page-head__actions`},null,8,[`value`])):t(``,!0)]),actions:u(()=>[i(n(ce),{value:y.value,"onUpdate:value":a[0]||=e=>y.value=e,options:A,size:`small`,class:`!w-[112px]`,"consistent-menu-width":!1},null,8,[`value`]),o.staff?t(``,!0):(g(),w(n(L),{key:0,size:`small`,class:`!font-bold`,onClick:a[1]||=e=>D.value=!0},{icon:u(()=>[i(n(_e),{size:15})]),default:u(()=>[a[10]||=r(` 新建工单 `,-1)]),_:1}))]),_:1},8,[`title`,`subtitle`]),l(`div`,pt,[l(`div`,mt,[i(H,{mode:`out-in`,"enter-active-class":`transition duration-[var(--motion-dur-fast)] ease-out`,"enter-from-class":`opacity-0 translate-y-1`,"leave-active-class":`transition duration-[var(--motion-dur-fast)] ease-out`,"leave-to-class":`opacity-0`,onEnter:te},{default:u(()=>[_.value&&!m.value.length?(g(),d(`div`,ht,[(g(),d(s,null,p(4,e=>i(n(me),{key:e,height:`58px`,sharp:!1})),64))])):N.value&&!m.value.length?(g(),d(`div`,gt,[i(Ce,{code:`ERR / NO LOAD`,title:`工单没读到`,hint:`多半是网络没跟上`},{icon:u(()=>[i(n(he),{size:28})]),_:1}),i(n(L),{size:`small`,onClick:a[2]||=e=>G()},{default:u(()=>[...a[11]||=[r(`重试`,-1)]]),_:1})])):m.value.length?(g(),w(K,{key:`populated`,tag:`ul`,class:`flex max-h-[62vh] list-none flex-col overflow-y-auto p-0`,"move-class":`transition duration-[var(--motion-dur-base)] ease-out`,"enter-from-class":`opacity-0`,onEnter:ne,onLeave:U},{default:u(()=>[(g(!0),d(s,null,p(m.value,e=>(g(),d(`li`,{key:e.id,class:`relative`,"data-ticket":e.id},[l(`button`,{type:`button`,class:`w-full border-b px-3.5 py-3 text-left transition-colors`,style:x({borderColor:`var(--border)`,backgroundColor:T.value===e.id?`var(--muted)`:`transparent`}),"aria-current":T.value===e.id?`true`:void 0,onClick:t=>ie(e)},[l(`div`,bt,[l(`span`,xt,v(e.subject),1),e.unread?(g(),w(n(Ue),{key:0,value:e.unread,type:`warning`},null,8,[`value`])):(g(),d(`span`,{key:1,class:`tech-label shrink-0 tech-label--cn text-xs`,style:x({color:e.status===`open`?`var(--status-printing)`:`var(--text-tertiary)`})},v(n(xe)[e.status]),5))]),l(`p`,St,v(e.last_body),1),l(`p`,Ct,[r(` 工单 `+v(e.id)+` `,1),o.staff&&e.owner_nickname?(g(),d(s,{key:0},[r(` · `+v(e.owner_nickname),1)],64)):t(``,!0),r(` · `+v(n(Se)(e.update_time))+` · `+v(e.msg_count)+` 条 `,1)])],12,yt)],8,vt))),128))]),_:1})):(g(),d(`div`,_t,[i(Ce,{code:`00 / NO TICKET`,title:o.staff?`无工单`:`尚未提交工单`,hint:o.staff?`学生提交后在此列示`:`打印相关问题 · 新建工单提交`},{icon:u(()=>[i(n(he),{size:28})]),_:1},8,[`title`,`hint`])]))]),_:1})]),l(`div`,wt,[i(H,{mode:`out-in`,"enter-active-class":`transition duration-[var(--motion-dur-fast)] ease-out`,"enter-from-class":`opacity-0 translate-y-1`,"leave-active-class":`transition duration-[var(--motion-dur-fast)] ease-out`,"leave-to-class":`opacity-0`},{default:u(()=>[j.value?(g(),w(ft,{key:j.value.id,"ticket-id":j.value.id,staff:o.staff,"current-user-id":o.currentUserId,onChanged:a[3]||=e=>G(!0)},null,8,[`ticket-id`,`staff`,`current-user-id`])):(g(),d(`div`,Tt,[i(Ce,{code:`00 / NO TICKET`,title:`从左侧选择工单`,hint:`窄屏以抽屉打开`},{icon:u(()=>[i(n(Xe),{size:28})]),_:1})]))]),_:1})])]),i(n(fe),{show:E.value,"onUpdate:show":a[5]||=e=>E.value=e,width:`min(92vw, 440px)`,placement:`right`},{default:u(()=>[i(n(pe),{"native-scrollbar":!1,"body-content-style":`padding: 0`},{default:u(()=>[l(`div`,Et,[i(H,{mode:`out-in`,"enter-active-class":`transition duration-[var(--motion-dur-fast)] ease-out`,"enter-from-class":`opacity-0 translate-y-1`,"leave-active-class":`transition duration-[var(--motion-dur-fast)] ease-out`,"leave-to-class":`opacity-0`},{default:u(()=>[j.value?(g(),w(ft,{key:j.value.id,"ticket-id":j.value.id,staff:o.staff,"current-user-id":o.currentUserId,onChanged:a[4]||=e=>G(!0)},null,8,[`ticket-id`,`staff`,`current-user-id`])):t(``,!0)]),_:1})])]),_:1})]),_:1},8,[`show`]),i(n(be),{show:D.value,"onUpdate:show":a[9]||=e=>D.value=e,preset:`card`,title:`新建工单`,class:`max-w-[520px]`,bordered:!1},{footer:u(()=>[l(`div`,Dt,[i(n(L),{quaternary:``,onClick:a[8]||=e=>D.value=!1},{default:u(()=>[...a[12]||=[r(`取消`,-1)]]),_:1}),i(n(L),{type:`primary`,class:`!font-bold`,loading:O.value,onClick:q},{default:u(()=>[...a[13]||=[r(` 提交工单 `,-1)]]),_:1},8,[`loading`])])]),default:u(()=>[i(n(ue),{label:`标题`,"show-feedback":!1},{default:u(()=>[i(n(de),{value:k.subject,"onUpdate:value":a[6]||=e=>k.subject=e,maxlength:60,"show-count":``,placeholder:`一句话说明问题`},null,8,[`value`])]),_:1}),i(n(ue),{label:`详细描述`,"show-feedback":!1},{default:u(()=>[i(n(de),{value:k.body,"onUpdate:value":a[7]||=e=>k.body=e,type:`textarea`,maxlength:1e3,"show-count":``,autosize:{minRows:4,maxRows:8},placeholder:`写清单号、遇到的问题与期望的处理方式`},null,8,[`value`])]),_:1})]),_:1},8,[`show`])],512))}});export{Ot as t};
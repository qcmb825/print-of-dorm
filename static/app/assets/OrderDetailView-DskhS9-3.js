import{v as e,x as t}from"./endpoints-CDVdCDAF.js";import{$ as n,A as r,D as i,E as a,F as o,Gt as s,I as c,O as l,P as u,Q as d,V as f,Wt as p,Y as m,dt as h,et as g,g as ee,h as te,k as _,kt as v,x as y,xt as b}from"./useApi-BPuI6ZR9-B4cwgxoE.js";import{A as x,Ht as S,O as C,Rt as w,S as T,Vt as E,Wt as D,Z as O,at as k,b as A,ct as j,et as M,k as ne,n as N,ut as P,zt as F}from"./createLucideIcon-DOmk2xkk.js";import{i as I}from"./Follower-BXPlzF8j.js";import{t as re}from"./Alert-DfEM73JC.js";import{n as L,t as R}from"./Skeleton-BC-k36eB.js";import{t as ie}from"./arrow-left-DRX1eLfp.js";import{n as ae,r as z,t as oe}from"./PrintDispatchDialog-CVVdIcUH.js";import{t as se}from"./file-exclamation-point-7BKL-Qn_.js";import{t as ce}from"./printer-ASpnvqQC.js";import{t as le}from"./refresh-cw-Da8SktBV.js";import{t as ue}from"./auth-BShsdi36.js";import{c as de}from"./index-CyyhTAKL.js";import{C as B,_ as fe,c as pe,d as V,f as me,g as he,l as H,m as U,n as ge,t as W,u as G,v as K,x as q,y as _e}from"./format-DO6BU8KH.js";import{t as ve}from"./RoleTag-BUnLgZMk.js";import{t as ye}from"./EmptyState-CItzRx19.js";import{t as be}from"./PageHeader-Ckh24jxP.js";import{t as xe}from"./StatusTag-Ce3FL-WL.js";var J={titleMarginMedium:`0 0 6px 0`,titleMarginLarge:`-2px 0 6px 0`,titleFontSizeMedium:`14px`,titleFontSizeLarge:`16px`,iconSizeMedium:`14px`,iconSizeLarge:`14px`};function Y(e){let{textColor3:t,infoColor:n,errorColor:r,successColor:i,warningColor:a,textColor1:o,textColor2:s,railColor:c,fontWeightStrong:l,fontSize:u}=e;return{...J,contentFontSize:u,titleFontWeight:l,circleBorder:`2px solid ${t}`,circleBorderInfo:`2px solid ${n}`,circleBorderError:`2px solid ${r}`,circleBorderSuccess:`2px solid ${i}`,circleBorderWarning:`2px solid ${a}`,iconColor:t,iconColorInfo:n,iconColorError:r,iconColorSuccess:i,iconColorWarning:a,titleTextColor:o,contentTextColor:s,metaTextColor:t,lineColor:c}}var X={name:`Timeline`,common:x,self:Y},Z=1.25,Se=F(`timeline`,`
 position: relative;
 width: 100%;
 display: flex;
 flex-direction: column;
 line-height: ${Z};
`,[S(`horizontal`,`
 flex-direction: row;
 `,[w(`>`,[F(`timeline-item`,`
 flex-shrink: 0;
 padding-right: 40px;
 `,[S(`dashed-line-type`,[w(`>`,[F(`timeline-item-timeline`,[E(`line`,`
 background-image: linear-gradient(90deg, var(--n-color-start), var(--n-color-start) 50%, transparent 50%, transparent 100%);
 background-size: 10px 1px;
 `)])])]),w(`>`,[F(`timeline-item-content`,`
 margin-top: calc(var(--n-icon-size) + 12px);
 `,[w(`>`,[E(`meta`,`
 margin-top: 6px;
 margin-bottom: unset;
 `)])]),F(`timeline-item-timeline`,`
 width: 100%;
 height: calc(var(--n-icon-size) + 12px);
 `,[E(`line`,`
 left: var(--n-icon-size);
 top: calc(var(--n-icon-size) / 2 - 1px);
 right: 0px;
 width: unset;
 height: 2px;
 `)])])])])]),S(`right-placement`,[F(`timeline-item`,[F(`timeline-item-content`,`
 text-align: right;
 margin-right: calc(var(--n-icon-size) + 12px);
 `),F(`timeline-item-timeline`,`
 width: var(--n-icon-size);
 right: 0;
 `)])]),S(`left-placement`,[F(`timeline-item`,[F(`timeline-item-content`,`
 margin-left: calc(var(--n-icon-size) + 12px);
 `),F(`timeline-item-timeline`,`
 left: 0;
 `)])]),F(`timeline-item`,`
 position: relative;
 `,[w(`&:last-child`,[F(`timeline-item-timeline`,[E(`line`,`
 display: none;
 `)]),F(`timeline-item-content`,[E(`meta`,`
 margin-bottom: 0;
 `)])]),F(`timeline-item-content`,[E(`title`,`
 margin: var(--n-title-margin);
 font-size: var(--n-title-font-size);
 transition: color .3s var(--n-bezier);
 font-weight: var(--n-title-font-weight);
 color: var(--n-title-text-color);
 `),E(`content`,`
 transition: color .3s var(--n-bezier);
 font-size: var(--n-content-font-size);
 color: var(--n-content-text-color);
 `),E(`meta`,`
 transition: color .3s var(--n-bezier);
 font-size: 12px;
 margin-top: 6px;
 margin-bottom: 20px;
 color: var(--n-meta-text-color);
 `)]),S(`dashed-line-type`,[F(`timeline-item-timeline`,[E(`line`,`
 --n-color-start: var(--n-line-color);
 transition: --n-color-start .3s var(--n-bezier);
 background-color: transparent;
 background-image: linear-gradient(180deg, var(--n-color-start), var(--n-color-start) 50%, transparent 50%, transparent 100%);
 background-size: 1px 10px;
 `)])]),F(`timeline-item-timeline`,`
 width: calc(var(--n-icon-size) + 12px);
 position: absolute;
 top: calc(var(--n-title-font-size) * ${Z} / 2 - var(--n-icon-size) / 2);
 height: 100%;
 `,[E(`circle`,`
 border: var(--n-circle-border);
 transition:
 background-color .3s var(--n-bezier),
 border-color .3s var(--n-bezier);
 width: var(--n-icon-size);
 height: var(--n-icon-size);
 border-radius: var(--n-icon-size);
 box-sizing: border-box;
 `),E(`icon`,`
 color: var(--n-icon-color);
 font-size: var(--n-icon-size);
 height: var(--n-icon-size);
 width: var(--n-icon-size);
 display: flex;
 align-items: center;
 justify-content: center;
 `),E(`line`,`
 transition: background-color .3s var(--n-bezier);
 position: absolute;
 top: var(--n-icon-size);
 left: calc(var(--n-icon-size) / 2 - 1px);
 bottom: 0px;
 width: 2px;
 background-color: var(--n-line-color);
 `)])])]),Ce={...C.props,horizontal:Boolean,itemPlacement:{type:String,default:`left`},size:{type:String,default:`medium`},iconSize:Number},Q=j(`n-timeline`),we=c({name:`Timeline`,props:Ce,setup(e,{slots:t}){let{mergedClsPrefixRef:i}=k(e),a=C(`Timeline`,`-timeline`,Se,X,e,i);return n(Q,{props:e,mergedThemeRef:a,mergedClsPrefixRef:i}),()=>{let{value:n}=i;return d(),r(`div`,{class:O([`${n}-timeline`,e.horizontal&&`${n}-timeline--horizontal`,`${n}-timeline--${e.size}-size`,!e.horizontal&&`${n}-timeline--${e.itemPlacement}-placement`])},[M(()=>t.default?.())],2)}}}),Te=c({name:`TimelineItem`,props:{time:[String,Number],title:String,content:String,color:String,lineType:{type:String,default:`default`},type:{type:String,default:`default`}},slots:Object,setup(e){let t=f(Q);t||P(`timeline-item`,"`n-timeline-item` must be placed inside `n-timeline`."),L();let{inlineThemeDisabled:n}=k(),r=a(()=>{let{props:{size:n,iconSize:r},mergedThemeRef:i}=t,{type:a}=e,{self:{titleTextColor:o,contentTextColor:s,metaTextColor:c,lineColor:l,titleFontWeight:u,contentFontSize:d,[D(`iconSize`,n)]:f,[D(`titleMargin`,n)]:p,[D(`titleFontSize`,n)]:m,[D(`circleBorder`,a)]:h,[D(`iconColor`,a)]:g},common:{cubicBezierEaseInOut:ee}}=i.value;return{"--n-bezier":ee,"--n-circle-border":h,"--n-icon-color":g,"--n-content-font-size":d,"--n-content-text-color":s,"--n-line-color":l,"--n-meta-text-color":c,"--n-title-font-size":m,"--n-title-font-weight":u,"--n-title-margin":p,"--n-title-text-color":o,"--n-icon-size":I(r)||f}}),i=n?ne(`timeline-item`,a(()=>{let{props:{size:n,iconSize:r}}=t,{type:i}=e;return`${n[0]}${r||`a`}${i[0]}`}),r,t.props):void 0;return{mergedClsPrefix:t.mergedClsPrefixRef,cssVars:n?void 0:r,themeClass:i?.themeClass,onRender:i?.onRender}},render(){let{mergedClsPrefix:e,color:t,onRender:n,$slots:a}=this;return n?.(),d(),r(`div`,{class:O([`${e}-timeline-item`,this.themeClass,`${e}-timeline-item--${this.type}-type`,`${e}-timeline-item--${this.lineType}-line-type`]),style:p(this.cssVars)},[i(`div`,{class:O(`${e}-timeline-item-timeline`)},[i(`div`,{class:O(`${e}-timeline-item-timeline__line`)},null,2),M(()=>T(a.icon,n=>n?(d(),r(`div`,{key:1,class:O(`${e}-timeline-item-timeline__icon`),style:p({color:t})},[M(()=>n)],6)):(d(),r(`div`,{key:2,class:O(`${e}-timeline-item-timeline__circle`),style:p({borderColor:t})},null,6))))],2),i(`div`,{class:O(`${e}-timeline-item-content`)},[M(()=>T(a.header,t=>t||this.title?(d(),r(`div`,{key:3,class:O(`${e}-timeline-item-content__title`)},[M(()=>t||this.title)],2)):null)),i(`div`,{class:O(`${e}-timeline-item-content__content`)},[M(()=>A(a.default,()=>[this.content]))],2),i(`div`,{class:O(`${e}-timeline-item-content__meta`)},[M(()=>A(a.footer,()=>[this.time]))],2)],2)],6)}}),Ee={class:`mx-auto max-w-[1000px]`},De={key:0,class:`flex flex-col gap-3`},Oe={key:1,class:`panel grid place-items-center py-16`},ke={class:`panel mb-3 p-4`},Ae={class:`flex flex-wrap items-start justify-between gap-3`},je={class:`min-w-0`},Me=[`title`],Ne={class:`tech-label mt-1 text-ink-3 tech-label--cn text-xs`},Pe={class:`flex shrink-0 flex-wrap items-center gap-2`},Fe={key:0,class:`mt-4 flex flex-wrap items-end justify-between gap-4 border-t pt-3`,style:{"border-color":`var(--border)`}},Ie={class:`tnum ml-auto font-heading text-4xl leading-none font-bold tracking-[0.08em] sm:text-5xl`},Le={key:0,class:`panel mb-3 p-4`},Re={class:`whitespace-pre-wrap break-words text-sm leading-6`},ze={class:`mb-3 grid gap-3 sm:grid-cols-2`},Be={class:`panel p-4`},Ve={class:`tech-label mb-1 flex items-center gap-1.5 text-ink-3 tech-label--cn text-xs`},He={class:`divide-y`,style:{"border-color":`var(--border)`}},Ue={class:`shrink-0 text-xs text-ink-3`},We=[`title`],Ge={key:0,class:`mt-1.5 text-xs text-ink-3`},Ke={key:1,class:`mt-1 whitespace-pre-wrap break-words p-2 text-sm leading-6`,style:{background:`var(--accent-tint-soft)`}},qe={key:2,class:`mt-1 text-sm text-ink-3`},Je={class:`flex flex-col gap-3`},Ye={class:`panel p-4`},Xe={class:`divide-y`,style:{"border-color":`var(--border)`}},Ze={class:`shrink-0 text-xs text-ink-3`},Qe=[`title`],$e={class:`panel p-4`},et={class:`divide-y`,style:{"border-color":`var(--border)`}},tt={class:`shrink-0 text-xs text-ink-3`},nt=[`title`],rt={key:0,class:`mt-3 space-y-1.5`},it={class:`tnum shrink-0 text-2xs text-ink-3`},at={class:`min-w-0 flex-1`},ot=[`title`],st={key:0},ct=[`title`],lt={class:`tnum shrink-0 text-2xs text-ink-3`},ut={key:2,class:`mt-3 text-xs text-ink-3`},dt={key:3,class:`mt-4 border-t pt-3`,style:{"border-color":`var(--border)`}},ft={class:`flex flex-wrap items-center gap-2`},pt={key:0,class:`tnum text-2xs text-ink-3`},mt={key:0,class:`mt-2 border p-2.5 text-xs leading-5`,style:{"border-color":`var(--warn)`,color:`var(--warn)`}},ht={class:`panel p-4`},gt={class:`tech-label mb-4 flex flex-wrap items-center gap-2 text-ink-3 tech-label--cn text-xs`},_t={class:`text-ink-3`},vt={class:`flex flex-wrap items-center gap-x-1.5 gap-y-1`},yt={class:`text-sm font-semibold`},bt={class:`text-xs text-ink-3`},xt={key:0,class:`mt-0.5 break-words text-xs leading-5 text-ink-3`},St={key:1,class:`text-xs leading-6 text-ink-3`},Ct={class:`tech-label mt-3 text-ink-3 tech-label--cn text-xs`},$=c({__name:`OrderDetailView`,setup(n){let c=te(),f=ee(),x=ue(),S=de(),C=a(()=>{let e=Array.isArray(c.params.id)?c.params.id[0]:c.params.id,t=Number(e);return Number.isInteger(t)&&t>0?t:null}),w=b(null),T=b([]),E=b(!1),D=b(null),O=a(()=>x.user?.id??0),k=a(()=>x.advancedAllowed),A=a(()=>{let e=w.value;return!e||e.claimed_by===null||!e.filename?!1:k.value||e.claimed_by===O.value}),j=a(()=>!!w.value&&me(w.value));function M(e){return B[e??`web`]??B.web}let ne=a(()=>{let e=w.value;if(!e)return[];let t=[{label:`规格`,value:`${e.color_type?W[e.color_type]:`黑白`} / ${e.duplex?q[e.duplex]:`单面`}`},{label:`份数`,value:H(e.copies)},{label:`纸张`,value:he(e.paper_name)},{label:`纸张备注`,value:e.paper_remark}];return e.filename&&(t.push({label:`文件名`,value:e.filename}),t.push({label:`文件大小`,value:G(e.file_size)})),t});function P(e){let t=w.value,n=ae(t??{},e),r=[];return n.priceItemName?r.push(n.priceItemName):(r.push(n.paperName??`—`),r.push(n.colorType?W[n.colorType]:`—`)),r.push(n.duplex?q[n.duplex]:`—`),r.push(n.copies===null?`—`:H(n.copies)),r.join(` · `)}let F=a(()=>{let e=w.value;return e?[{label:`账号昵称`,value:e.owner_nickname},{label:`姓名`,value:e.owner_real_name},{label:`学号`,value:e.owner_student_id},{label:`宿舍`,value:e.owner_dorm},{label:`联系方式`,value:pe(e.owner_contact_type,e.owner_contact)}]:[]}),I=a(()=>{let e=w.value;return e?[{label:`单号`,value:fe(e.pickup_code)},{label:`来源`,value:M(e.source)},{label:`金额`,value:K(e.price)},{label:`预估价`,value:e.est_price===null||e.est_price===void 0?null:e.est_pages?`${K(e.est_price)}（按 ${e.est_pages} 页估算）`:K(e.est_price)},{label:`接单人`,value:e.claimer_nickname},{label:`接单时间`,value:e.claim_time?V(e.claim_time):null},{label:`计费人`,value:e.pricer_nickname},{label:`计费时间`,value:e.price_time?V(e.price_time):null},{label:`提交时间`,value:V(e.create_time)},{label:`最后更新`,value:V(e.update_time)}]:[]});async function L(){if(C.value!==null){E.value=!0;try{let t=await e.detail(C.value);w.value=t.order,T.value=t.logs}catch(e){S.error(e instanceof t?e.message:`订单详情读取失败`)}finally{E.value=!1}}}let J=b([]),Y=a(()=>J.value.length>0),X=b(null),Z=a(()=>{let e=w.value;return!e||!Y.value||j.value||!e.filename||e.claimed_by===null||!(k.value||e.claimed_by===O.value)?!1:e.status===`待打印`||e.status===`打印中`});async function Se(){try{let t=await e.printerStatus();J.value=t.printers}catch{J.value=[]}}function Ce(){w.value&&Y.value&&(X.value=w.value)}async function Q(){X.value=null,await L()}async function $(n,r,i){let a=w.value;if(a){D.value=n??0;try{await e.download(a.id,r,i,n??void 0),await L()}catch(e){S.error(e instanceof t?e.message:`下载未完成 · 稍后重试`)}finally{D.value=null}}}function wt(){f.push(`/staff/orders`)}return m(()=>{L(),Se()}),(e,t)=>(d(),r(`div`,Ee,[o(be,{title:w.value?`订单 #${w.value.id}`:`订单详情`,subtitle:`订单信息与操作记录`},{actions:h(()=>[o(v(N),{size:`small`,quaternary:``,onClick:wt},{icon:h(()=>[o(v(ie),{size:15})]),default:h(()=>[t[3]||=u(` 返回订单台 `,-1)]),_:1}),o(v(N),{size:`small`,quaternary:``,loading:E.value,onClick:t[0]||=e=>L()},{icon:h(()=>[o(v(le),{size:15})]),default:h(()=>[t[4]||=u(` 刷新 `,-1)]),_:1},8,[`loading`])]),_:1},8,[`title`]),E.value&&!w.value?(d(),r(`div`,De,[o(v(R),{height:`96px`,sharp:!1}),o(v(R),{height:`180px`,sharp:!1}),o(v(R),{height:`240px`,sharp:!1})])):w.value?(d(),r(y,{key:2},[i(`div`,ke,[i(`div`,Ae,[i(`div`,je,[i(`h2`,{class:`truncate text-lg font-bold`,title:w.value.preset_content??w.value.filename},s(v(U)(w.value)),9,Me),i(`p`,Ne,` 提交于 `+s(v(V)(w.value.create_time)),1)]),i(`div`,Pe,[o(xe,{status:w.value.status},null,8,[`status`]),i(`span`,{class:`tnum font-heading text-xl font-bold`,style:p({color:w.value.price===null||w.value.price===void 0?`var(--text-quaternary)`:`var(--accent-text)`})},s(v(K)(w.value.price)),5)])]),w.value.pickup_code?(d(),r(`div`,Fe,[t[5]||=i(`span`,{class:`readout pb-1.5`},`取件单号 / PICKUP CODE`,-1),i(`span`,Ie,s(w.value.pickup_code),1)])):_(``,!0),!w.value.file_exists&&!j.value?(d(),l(v(re),{key:1,type:`warning`,bordered:!1,class:`mt-3`,title:`文件不存在 · 需人工处理`},{default:h(()=>[...t[6]||=[u(` 订单记录仍在，上传目录里已经找不到这份文件。先确认是否被手工清理过， 再决定这一单怎么处理。 `,-1)]]),_:1})):_(``,!0)]),j.value?(d(),r(`section`,Le,[t[7]||=i(`h3`,{class:`tech-label mb-1 text-ink-3 tech-label--cn text-xs`},`预设打印服务`,-1),i(`p`,Re,s(w.value.preset_content),1),t[8]||=i(`p`,{class:`mt-2 text-xs text-ink-3`},` 这一单没有上传文件 · 上面那段是下单当时的快照； 预设后来改过或删了，此处仍是学生当时看到的原文。 `,-1)])):_(``,!0),i(`div`,ze,[i(`section`,Be,[i(`h3`,Ve,[t[9]||=u(` 打印要求 `,-1),!w.value.file_exists&&!j.value?(d(),l(v(se),{key:0,size:13})):_(``,!0)]),i(`dl`,He,[(d(!0),r(y,null,g(ne.value,e=>(d(),r(`div`,{key:e.label,class:`flex items-baseline justify-between gap-3 py-1.5`,style:{"border-color":`var(--border)`}},[i(`dt`,Ue,s(e.label),1),i(`dd`,{class:`min-w-0 truncate text-right text-sm`,title:e.value??``},s(e.value??`—`),9,We)]))),128))]),w.value.duplex===`mixed`?(d(),r(`p`,Ge,` 各份不同，见下方清单。 `)):_(``,!0),t[10]||=i(`p`,{class:`mt-2 text-xs text-ink-3`},`备注`,-1),w.value.remark?(d(),r(`p`,Ke,s(w.value.remark),1)):(d(),r(`p`,qe,`学生未填写备注`))]),i(`div`,Je,[i(`section`,Ye,[t[11]||=i(`h3`,{class:`tech-label mb-1 text-ink-3 tech-label--cn text-xs`},`下单人`,-1),i(`dl`,Xe,[(d(!0),r(y,null,g(F.value,e=>(d(),r(`div`,{key:e.label,class:`flex items-baseline justify-between gap-3 py-1.5`,style:{"border-color":`var(--border)`}},[i(`dt`,Ze,s(e.label),1),i(`dd`,{class:`min-w-0 truncate text-right text-sm`,title:e.value??``},s(e.value??`—`),9,Qe)]))),128))])]),i(`section`,$e,[t[12]||=i(`h3`,{class:`tech-label mb-1 text-ink-3 tech-label--cn text-xs`},`流程信息`,-1),i(`dl`,et,[(d(!0),r(y,null,g(I.value,e=>(d(),r(`div`,{key:e.label,class:`flex items-baseline justify-between gap-3 py-1.5`,style:{"border-color":`var(--border)`}},[i(`dt`,tt,s(e.label),1),i(`dd`,{class:`tnum min-w-0 break-words text-right text-sm`,title:e.value??``},s(e.value??`—`),9,nt)]))),128))]),A.value&&w.value.files?.length?(d(),r(`ul`,rt,[(d(!0),r(y,null,g(w.value.files,(e,t)=>(d(),r(`li`,{key:e.id,class:`flex items-center gap-2`},[i(`span`,it,s(t+1)+`.`,1),i(`span`,at,[i(`span`,{class:`block truncate text-xs`,title:e.filename,style:p(e.exists?``:`color: var(--warn)`)},[u(s(e.filename)+` `,1),e.exists?_(``,!0):(d(),r(`span`,st,`· 不在服务器上了`))],12,ot),i(`span`,{class:`block truncate text-2xs text-ink-3`,title:P(e)},s(P(e)),9,ct)]),i(`span`,lt,s(e.size===null?``:v(G)(e.size)),1),e.exists?(d(),l(v(N),{key:0,size:`tiny`,quaternary:``,loading:D.value===e.id,title:`下载「${e.filename}」`,onClick:t=>$(e.id,e.filename,e.size??void 0)},{icon:h(()=>[o(v(z),{size:13})]),_:1},8,[`loading`,`title`,`onClick`])):_(``,!0)]))),128))])):A.value?(d(),l(v(N),{key:1,size:`small`,block:``,class:`mt-3`,loading:D.value!==null,onClick:t[1]||=e=>$(w.value.files?.[0]?.id??null,v(U)(w.value),w.value.files?.[0]?.size??w.value.file_size??void 0)},{icon:h(()=>[o(v(z),{size:14})]),default:h(()=>[u(` 下载文件（`+s(v(G)(w.value.file_size))+`） `,1)]),_:1},8,[`loading`])):w.value.claimed_by===null?(d(),r(`p`,ut,` 尚未接单 · 接单后可下载文件 `)):_(``,!0),Z.value?(d(),r(`div`,dt,[i(`div`,ft,[o(v(N),{size:`small`,type:w.value.print_sent_time&&!w.value.print_error?`default`:`primary`,quaternary:!(!w.value.print_sent_time||w.value.print_error),onClick:Ce},{icon:h(()=>[o(v(ce),{size:14})]),default:h(()=>[u(` `+s(w.value.print_sent_time&&!w.value.print_error?`重新下发到打印机`:`下发打印机`),1)]),_:1},8,[`type`,`quaternary`]),w.value.print_sent_time?(d(),r(`span`,pt,[u(` 上次下发 `+s(v(V)(w.value.print_sent_time))+` `,1),w.value.print_job_id?(d(),r(y,{key:0},[u(`· 任务号 `+s(w.value.print_job_id),1)],64)):_(``,!0)])):_(``,!0)]),w.value.print_error?(d(),r(`p`,mt,` 上次下发失败：`+s(w.value.print_error),1)):_(``,!0)])):_(``,!0)])])]),i(`section`,ht,[i(`h3`,gt,[t[13]||=u(` 操作记录 `,-1),i(`span`,_t,s(T.value.length)+` 条`,1)]),T.value.length?(d(),l(v(we),{key:0},{default:h(()=>[(d(!0),r(y,null,g(T.value,e=>(d(),l(v(Te),{key:e.id,time:v(V)(e.create_time),color:v(ge)[e.action]},{default:h(()=>[i(`div`,vt,[i(`span`,yt,s(e.action_label),1),i(`span`,bt,s(e.actor_nickname??`（账号已注销）`),1),e.actor_role?(d(),l(ve,{key:0,role:e.actor_role},null,8,[`role`])):_(``,!0)]),e.detail?(d(),r(`p`,xt,s(e.detail),1)):_(``,!0)]),_:2},1032,[`time`,`color`]))),128))]),_:1})):(d(),r(`p`,St,` 这一单暂无操作记录 · 留痕功能晚于订单本身，升级前的步骤不做倒推补录。 `))]),i(`p`,Ct,`最后更新 `+s(v(_e)(w.value.update_time)),1)],64)):(d(),r(`div`,Oe,[o(ye,{tone:`alarm`,code:`ERR / 404`,title:C.value===null?`订单不存在`:`无此订单 · 核对后重试`,hint:`地址栏里的编号可能有误，或这一单已经被撤回了`},null,8,[`title`])])),o(oe,{show:X.value!==null,order:X.value,printers:J.value,onClose:t[2]||=e=>X.value=null,onDispatched:Q},null,8,[`show`,`order`,`printers`])]))}});export{$ as default};
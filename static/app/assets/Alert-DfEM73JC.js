import{A as e,D as t,E as n,I as r,O as i,Q as a,U as o,xt as s}from"./useApi-BPuI6ZR9-B4cwgxoE.js";import{A as c,Ht as l,M as u,O as d,Rt as f,S as p,Vt as m,Wt as h,Z as g,_,at as v,b as y,et as b,h as x,j as S,k as C,zt as w}from"./createLucideIcon-DOmk2xkk.js";import{O as T}from"./event-B-2xIZiT.js";import{u as E}from"./motion-Cr1B-OTV.js";import{_ as D,g as O,h as k,m as A,v as j,y as M}from"./index-CyyhTAKL.js";var N={iconMargin:`11px 8px 0 12px`,iconMarginRtl:`11px 12px 0 8px`,iconSize:`24px`,closeIconSize:`16px`,closeSize:`20px`,closeMargin:`13px 14px 0 0`,closeMarginRtl:`13px 0 0 14px`,padding:`13px`};function P(e){let{lineHeight:t,borderRadius:n,fontWeightStrong:r,baseColor:i,dividerColor:a,actionColor:o,textColor1:s,textColor2:c,closeColorHover:l,closeColorPressed:d,closeIconColor:f,closeIconColorHover:p,closeIconColorPressed:m,infoColor:h,successColor:g,warningColor:_,errorColor:v,fontSize:y}=e;return{...N,fontSize:y,lineHeight:t,titleFontWeight:r,borderRadius:n,border:`1px solid ${a}`,color:o,titleTextColor:s,iconColor:c,contentTextColor:c,closeBorderRadius:n,closeColorHover:l,closeColorPressed:d,closeIconColor:f,closeIconColorHover:p,closeIconColorPressed:m,borderInfo:`1px solid ${u(i,S(h,{alpha:.25}))}`,colorInfo:u(i,S(h,{alpha:.08})),titleTextColorInfo:s,iconColorInfo:h,contentTextColorInfo:c,closeColorHoverInfo:l,closeColorPressedInfo:d,closeIconColorInfo:f,closeIconColorHoverInfo:p,closeIconColorPressedInfo:m,borderSuccess:`1px solid ${u(i,S(g,{alpha:.25}))}`,colorSuccess:u(i,S(g,{alpha:.08})),titleTextColorSuccess:s,iconColorSuccess:g,contentTextColorSuccess:c,closeColorHoverSuccess:l,closeColorPressedSuccess:d,closeIconColorSuccess:f,closeIconColorHoverSuccess:p,closeIconColorPressedSuccess:m,borderWarning:`1px solid ${u(i,S(_,{alpha:.33}))}`,colorWarning:u(i,S(_,{alpha:.08})),titleTextColorWarning:s,iconColorWarning:_,contentTextColorWarning:c,closeColorHoverWarning:l,closeColorPressedWarning:d,closeIconColorWarning:f,closeIconColorHoverWarning:p,closeIconColorPressedWarning:m,borderError:`1px solid ${u(i,S(v,{alpha:.25}))}`,colorError:u(i,S(v,{alpha:.08})),titleTextColorError:s,iconColorError:v,contentTextColorError:c,closeColorHoverError:l,closeColorPressedError:d,closeIconColorError:f,closeIconColorHoverError:p,closeIconColorPressedError:m}}var F={name:`Alert`,common:c,self:P},I=w(`alert`,`
 line-height: var(--n-line-height);
 border-radius: var(--n-border-radius);
 position: relative;
 transition: background-color .3s var(--n-bezier);
 background-color: var(--n-color);
 text-align: start;
 word-break: break-word;
`,[m(`border`,`
 border-radius: inherit;
 position: absolute;
 left: 0;
 right: 0;
 top: 0;
 bottom: 0;
 transition: border-color .3s var(--n-bezier);
 border: var(--n-border);
 pointer-events: none;
 `),l(`closable`,[w(`alert-body`,[m(`title`,`
 padding-right: 24px;
 `)])]),m(`icon`,{color:`var(--n-icon-color)`}),w(`alert-body`,{padding:`var(--n-padding)`},[m(`title`,{color:`var(--n-title-text-color)`}),m(`content`,{color:`var(--n-content-text-color)`})]),A({originalTransition:`transform .3s var(--n-bezier)`,enterToProps:{transform:`scale(1)`},leaveToProps:{transform:`scale(0.9)`}}),m(`icon`,`
 position: absolute;
 left: 0;
 top: 0;
 align-items: center;
 justify-content: center;
 display: flex;
 width: var(--n-icon-size);
 height: var(--n-icon-size);
 font-size: var(--n-icon-size);
 margin: var(--n-icon-margin);
 `),m(`close`,`
 transition:
 color .3s var(--n-bezier),
 background-color .3s var(--n-bezier);
 position: absolute;
 right: 0;
 top: 0;
 margin: var(--n-close-margin);
 `),l(`show-icon`,[w(`alert-body`,{paddingLeft:`calc(var(--n-icon-margin-left) + var(--n-icon-size) + var(--n-icon-margin-right))`})]),l(`right-adjust`,[w(`alert-body`,{paddingRight:`calc(var(--n-close-size) + var(--n-padding) + 2px)`})]),w(`alert-body`,`
 border-radius: var(--n-border-radius);
 transition: border-color .3s var(--n-bezier);
 `,[m(`title`,`
 transition: color .3s var(--n-bezier);
 font-size: 16px;
 line-height: 19px;
 font-weight: var(--n-title-font-weight);
 `,[f(`& +`,[m(`content`,{marginTop:`9px`})])]),m(`content`,{transition:`color .3s var(--n-bezier)`,fontSize:`var(--n-font-size)`})]),m(`icon`,{transition:`color .3s var(--n-bezier)`})]),L={...d.props,title:String,showIcon:{type:Boolean,default:!0},type:{type:String,default:`default`},bordered:{type:Boolean,default:!0},closable:Boolean,onClose:Function,onAfterLeave:Function,onAfterHide:Function},R=r({name:`Alert`,inheritAttrs:!1,props:L,slots:Object,setup(e){let{mergedClsPrefixRef:t,mergedBorderedRef:r,inlineThemeDisabled:i,mergedRtlRef:a}=v(e),o=d(`Alert`,`-alert`,I,F,e,t),c=_(`Alert`,a,t),l=n(()=>{let{common:{cubicBezierEaseInOut:t},self:n}=o.value,{fontSize:r,borderRadius:i,titleFontWeight:a,lineHeight:s,iconSize:c,iconMargin:l,iconMarginRtl:u,closeIconSize:d,closeBorderRadius:f,closeSize:p,closeMargin:m,closeMarginRtl:g,padding:_}=n,{type:v}=e,{left:y,right:b}=E(l);return{"--n-bezier":t,"--n-color":n[h(`color`,v)],"--n-close-icon-size":d,"--n-close-border-radius":f,"--n-close-color-hover":n[h(`closeColorHover`,v)],"--n-close-color-pressed":n[h(`closeColorPressed`,v)],"--n-close-icon-color":n[h(`closeIconColor`,v)],"--n-close-icon-color-hover":n[h(`closeIconColorHover`,v)],"--n-close-icon-color-pressed":n[h(`closeIconColorPressed`,v)],"--n-icon-color":n[h(`iconColor`,v)],"--n-border":n[h(`border`,v)],"--n-title-text-color":n[h(`titleTextColor`,v)],"--n-content-text-color":n[h(`contentTextColor`,v)],"--n-line-height":s,"--n-border-radius":i,"--n-font-size":r,"--n-title-font-weight":a,"--n-icon-size":c,"--n-icon-margin":l,"--n-icon-margin-rtl":u,"--n-close-size":p,"--n-close-margin":m,"--n-close-margin-rtl":g,"--n-padding":_,"--n-icon-margin-left":y,"--n-icon-margin-right":b}}),u=i?C(`alert`,n(()=>e.type[0]),l,e):void 0,f=s(!0),p=()=>{let{onAfterLeave:t,onAfterHide:n}=e;t&&t(),n&&n()};return{rtlEnabled:c,mergedClsPrefix:t,mergedBordered:r,visible:f,handleCloseClick:()=>{Promise.resolve(e.onClose?.()).then(e=>{e!==!1&&(f.value=!1)})},handleAfterLeave:()=>{p()},mergedTheme:o,cssVars:i?void 0:l,themeClass:u?.themeClass,onRender:u?.onRender}},render(){return this.onRender?.(),a(),i(x,{onAfterLeave:this.handleAfterLeave},{default:()=>{let{mergedClsPrefix:n,$slots:r}=this,s={class:[`${n}-alert`,this.themeClass,this.closable&&`${n}-alert--closable`,this.showIcon&&`${n}-alert--show-icon`,!this.title&&this.closable&&`${n}-alert--right-adjust`,this.rtlEnabled&&`${n}-alert--rtl`],style:this.cssVars,role:`alert`};return this.visible?(a(),e(`div`,o({key:1},o(this.$attrs,s)),[b(()=>this.closable&&(a(),i(M,{clsPrefix:n,class:g(`${n}-alert__close`),onClick:this.handleCloseClick},null,8,[`clsPrefix`,`class`,`onClick`]))),b(()=>this.bordered&&(a(),e(`div`,{class:g(`${n}-alert__border`)},null,2))),b(()=>this.showIcon&&(a(),e(`div`,{class:g(`${n}-alert__icon`),"aria-hidden":`true`},[b(()=>y(r.icon,()=>[(a(),i(T,{clsPrefix:n},{default:()=>{switch(this.type){case`success`:return a(),i(O,{key:3});case`info`:return a(),i(D,{key:4});case`warning`:return a(),i(k,{key:5});case`error`:return a(),i(j,{key:6});default:return null}}},1032,[`clsPrefix`]))]))],2))),t(`div`,{class:g([`${n}-alert-body`,this.mergedBordered&&`${n}-alert-body--bordered`])},[b(()=>p(r.header,t=>{let r=t||this.title;return r?(a(),e(`div`,{key:2,class:g(`${n}-alert-body__title`)},[b(()=>r)],2)):null})),b(()=>r.default&&(a(),e(`div`,{class:g(`${n}-alert-body__content`)},[b(()=>r.default())],2)))],2)],16)):null}},1032,[`onAfterLeave`])}});export{R as t};
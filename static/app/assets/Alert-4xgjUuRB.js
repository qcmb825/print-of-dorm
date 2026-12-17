import{L as e,Mt as t,R as n,V as r,et as i,lt as a,q as o,z as s}from"./client-BEiZIFW6.js";import{$t as c,G as l,H as u,I as d,K as f,P as p,Qt as m,U as h,W as g,dt as _,in as v,j as y,k as b,mt as x,nn as S,tn as C,yt as w}from"./motion-BBb5TEae.js";import{O as T}from"./event-C7kjqQ5b.js";import{i as E}from"./misc-ILuaUA1n.js";import{_ as D,g as O,h as k,m as A,v as j,y as M}from"./index-DnT-O5Cs.js";var N={iconMargin:`11px 8px 0 12px`,iconMarginRtl:`11px 12px 0 8px`,iconSize:`24px`,closeIconSize:`16px`,closeSize:`20px`,closeMargin:`13px 14px 0 0`,closeMarginRtl:`13px 0 0 14px`,padding:`13px`};function P(e){let{lineHeight:t,borderRadius:n,fontWeightStrong:r,baseColor:i,dividerColor:a,actionColor:o,textColor1:s,textColor2:c,closeColorHover:u,closeColorPressed:d,closeIconColor:p,closeIconColorHover:m,closeIconColorPressed:h,infoColor:g,successColor:_,warningColor:v,errorColor:y,fontSize:b}=e;return{...N,fontSize:b,lineHeight:t,titleFontWeight:r,borderRadius:n,border:`1px solid ${a}`,color:o,titleTextColor:s,iconColor:c,contentTextColor:c,closeBorderRadius:n,closeColorHover:u,closeColorPressed:d,closeIconColor:p,closeIconColorHover:m,closeIconColorPressed:h,borderInfo:`1px solid ${f(i,l(g,{alpha:.25}))}`,colorInfo:f(i,l(g,{alpha:.08})),titleTextColorInfo:s,iconColorInfo:g,contentTextColorInfo:c,closeColorHoverInfo:u,closeColorPressedInfo:d,closeIconColorInfo:p,closeIconColorHoverInfo:m,closeIconColorPressedInfo:h,borderSuccess:`1px solid ${f(i,l(_,{alpha:.25}))}`,colorSuccess:f(i,l(_,{alpha:.08})),titleTextColorSuccess:s,iconColorSuccess:_,contentTextColorSuccess:c,closeColorHoverSuccess:u,closeColorPressedSuccess:d,closeIconColorSuccess:p,closeIconColorHoverSuccess:m,closeIconColorPressedSuccess:h,borderWarning:`1px solid ${f(i,l(v,{alpha:.33}))}`,colorWarning:f(i,l(v,{alpha:.08})),titleTextColorWarning:s,iconColorWarning:v,contentTextColorWarning:c,closeColorHoverWarning:u,closeColorPressedWarning:d,closeIconColorWarning:p,closeIconColorHoverWarning:m,closeIconColorPressedWarning:h,borderError:`1px solid ${f(i,l(y,{alpha:.25}))}`,colorError:f(i,l(y,{alpha:.08})),titleTextColorError:s,iconColorError:y,contentTextColorError:c,closeColorHoverError:u,closeColorPressedError:d,closeIconColorError:p,closeIconColorHoverError:m,closeIconColorPressedError:h}}var F={name:`Alert`,common:g,self:P},I=c(`alert`,`
 line-height: var(--n-line-height);
 border-radius: var(--n-border-radius);
 position: relative;
 transition: background-color .3s var(--n-bezier);
 background-color: var(--n-color);
 text-align: start;
 word-break: break-word;
`,[C(`border`,`
 border-radius: inherit;
 position: absolute;
 left: 0;
 right: 0;
 top: 0;
 bottom: 0;
 transition: border-color .3s var(--n-bezier);
 border: var(--n-border);
 pointer-events: none;
 `),S(`closable`,[c(`alert-body`,[C(`title`,`
 padding-right: 24px;
 `)])]),C(`icon`,{color:`var(--n-icon-color)`}),c(`alert-body`,{padding:`var(--n-padding)`},[C(`title`,{color:`var(--n-title-text-color)`}),C(`content`,{color:`var(--n-content-text-color)`})]),A({originalTransition:`transform .3s var(--n-bezier)`,enterToProps:{transform:`scale(1)`},leaveToProps:{transform:`scale(0.9)`}}),C(`icon`,`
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
 `),C(`close`,`
 transition:
 color .3s var(--n-bezier),
 background-color .3s var(--n-bezier);
 position: absolute;
 right: 0;
 top: 0;
 margin: var(--n-close-margin);
 `),S(`show-icon`,[c(`alert-body`,{paddingLeft:`calc(var(--n-icon-margin-left) + var(--n-icon-size) + var(--n-icon-margin-right))`})]),S(`right-adjust`,[c(`alert-body`,{paddingRight:`calc(var(--n-close-size) + var(--n-padding) + 2px)`})]),c(`alert-body`,`
 border-radius: var(--n-border-radius);
 transition: border-color .3s var(--n-bezier);
 `,[C(`title`,`
 transition: color .3s var(--n-bezier);
 font-size: 16px;
 line-height: 19px;
 font-weight: var(--n-title-font-weight);
 `,[m(`& +`,[C(`content`,{marginTop:`9px`})])]),C(`content`,{transition:`color .3s var(--n-bezier)`,fontSize:`var(--n-font-size)`})]),C(`icon`,{transition:`color .3s var(--n-bezier)`})]),L={...u.props,title:String,showIcon:{type:Boolean,default:!0},type:{type:String,default:`default`},bordered:{type:Boolean,default:!0},closable:Boolean,onClose:Function,onAfterLeave:Function,onAfterHide:Function},R=o({name:`Alert`,inheritAttrs:!1,props:L,slots:Object,setup(n){let{mergedClsPrefixRef:r,mergedBorderedRef:i,inlineThemeDisabled:a,mergedRtlRef:o}=w(n),s=u(`Alert`,`-alert`,I,F,n,r),c=y(`Alert`,o,r),l=e(()=>{let{common:{cubicBezierEaseInOut:e},self:t}=s.value,{fontSize:r,borderRadius:i,titleFontWeight:a,lineHeight:o,iconSize:c,iconMargin:l,iconMarginRtl:u,closeIconSize:d,closeBorderRadius:f,closeSize:p,closeMargin:m,closeMarginRtl:h,padding:g}=t,{type:_}=n,{left:y,right:b}=E(l);return{"--n-bezier":e,"--n-color":t[v(`color`,_)],"--n-close-icon-size":d,"--n-close-border-radius":f,"--n-close-color-hover":t[v(`closeColorHover`,_)],"--n-close-color-pressed":t[v(`closeColorPressed`,_)],"--n-close-icon-color":t[v(`closeIconColor`,_)],"--n-close-icon-color-hover":t[v(`closeIconColorHover`,_)],"--n-close-icon-color-pressed":t[v(`closeIconColorPressed`,_)],"--n-icon-color":t[v(`iconColor`,_)],"--n-border":t[v(`border`,_)],"--n-title-text-color":t[v(`titleTextColor`,_)],"--n-content-text-color":t[v(`contentTextColor`,_)],"--n-line-height":o,"--n-border-radius":i,"--n-font-size":r,"--n-title-font-weight":a,"--n-icon-size":c,"--n-icon-margin":l,"--n-icon-margin-rtl":u,"--n-close-size":p,"--n-close-margin":m,"--n-close-margin-rtl":h,"--n-padding":g,"--n-icon-margin-left":y,"--n-icon-margin-right":b}}),d=a?h(`alert`,e(()=>n.type[0]),l,n):void 0,f=t(!0),p=()=>{let{onAfterLeave:e,onAfterHide:t}=n;e&&e(),t&&t()};return{rtlEnabled:c,mergedClsPrefix:r,mergedBordered:i,visible:f,handleCloseClick:()=>{Promise.resolve(n.onClose?.()).then(e=>{e!==!1&&(f.value=!1)})},handleAfterLeave:()=>{p()},mergedTheme:s,cssVars:a?void 0:l,themeClass:d?.themeClass,onRender:d?.onRender}},render(){return this.onRender?.(),a(),s(b,{onAfterLeave:this.handleAfterLeave},{default:()=>{let{mergedClsPrefix:e,$slots:t}=this,o={class:[`${e}-alert`,this.themeClass,this.closable&&`${e}-alert--closable`,this.showIcon&&`${e}-alert--show-icon`,!this.title&&this.closable&&`${e}-alert--right-adjust`,this.rtlEnabled&&`${e}-alert--rtl`],style:this.cssVars,role:`alert`};return this.visible?(a(),r(`div`,i({key:1},i(this.$attrs,o)),[x(()=>this.closable&&(a(),s(M,{clsPrefix:e,class:_(`${e}-alert__close`),onClick:this.handleCloseClick},null,8,[`clsPrefix`,`class`,`onClick`]))),x(()=>this.bordered&&(a(),r(`div`,{class:_(`${e}-alert__border`)},null,2))),x(()=>this.showIcon&&(a(),r(`div`,{class:_(`${e}-alert__icon`),"aria-hidden":`true`},[x(()=>p(t.icon,()=>[(a(),s(T,{clsPrefix:e},{default:()=>{switch(this.type){case`success`:return a(),s(O,{key:3});case`info`:return a(),s(D,{key:4});case`warning`:return a(),s(k,{key:5});case`error`:return a(),s(j,{key:6});default:return null}}},1032,[`clsPrefix`]))]))],2))),n(`div`,{class:_([`${e}-alert-body`,this.mergedBordered&&`${e}-alert-body--bordered`])},[x(()=>d(t.header,t=>{let n=t||this.title;return n?(a(),r(`div`,{key:2,class:_(`${e}-alert-body__title`)},[x(()=>n)],2)):null})),x(()=>t.default&&(a(),r(`div`,{class:_(`${e}-alert-body__content`)},[x(()=>t.default())],2)))],2)],16)):null}},1032,[`onAfterLeave`])}});export{R as t};
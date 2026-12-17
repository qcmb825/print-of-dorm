import{Ct as e,K as t,L as n,Lt as r,M as i,Mt as a,Q as o,R as s,V as c,X as l,bt as u,et as d,ft as f,it as p,lt as m,ot as h,q as g,tn as _,tt as v,ut as y,yt as b,z as x}from"./client-BEiZIFW6.js";import{$t as S,A as C,B as w,C as T,G as E,H as D,I as O,O as k,P as A,Qt as j,R as M,St as N,U as P,V as F,W as I,dt as L,fn as R,ft as z,gt as ee,in as B,j as te,ln as V,mt as H,nn as U,rn as W,tn as G,ut as K,yt as ne,z as q}from"./motion-BBb5TEae.js";import{i as J,t as re}from"./Suffix-CNS0XOHE.js";import{A as ie,O as ae,a as oe,c as se,d as Y,h as X,k as ce,n as le,r as Z}from"./event-C7kjqQ5b.js";import{n as ue,o as de,r as fe,t as pe}from"./create-BmjDnC9p.js";import{a as me,c as he,n as ge,o as _e,r as ve,s as ye,t as be}from"./Follower-jooDhOTs.js";import{i as Q,r as xe}from"./misc-ILuaUA1n.js";import{n as Se,t as Ce}from"./cssr-COwMf0bv.js";import{t as we}from"./use-merged-state-Bsrs1iY3.js";import{t as Te}from"./use-compitable-BlExxemR.js";import{n as Ee,t as De}from"./focus-detector-DLfN-nWi.js";import{p as Oe,y as ke}from"./index-DnT-O5Cs.js";var Ae={iconSizeTiny:`28px`,iconSizeSmall:`34px`,iconSizeMedium:`40px`,iconSizeLarge:`46px`,iconSizeHuge:`52px`};function je(e){let{textColorDisabled:t,iconColor:n,textColor2:r,fontSizeTiny:i,fontSizeSmall:a,fontSizeMedium:o,fontSizeLarge:s,fontSizeHuge:c}=e;return{...Ae,fontSizeTiny:i,fontSizeSmall:a,fontSizeMedium:o,fontSizeLarge:s,fontSizeHuge:c,textColor:t,iconColor:n,extraTextColor:r}}var Me={name:`Empty`,common:I,self:je},Ne=g({name:`Empty`,render(){return(()=>{let e=K(`15c1a247ae156450`);return e[0]||=s(`svg`,{viewBox:`0 0 28 28`,fill:`none`,xmlns:`http://www.w3.org/2000/svg`},[s(`path`,{d:`M26 7.5C26 11.0899 23.0899 14 19.5 14C15.9101 14 13 11.0899 13 7.5C13 3.91015 15.9101 1 19.5 1C23.0899 1 26 3.91015 26 7.5ZM16.8536 4.14645C16.6583 3.95118 16.3417 3.95118 16.1464 4.14645C15.9512 4.34171 15.9512 4.65829 16.1464 4.85355L18.7929 7.5L16.1464 10.1464C15.9512 10.3417 15.9512 10.6583 16.1464 10.8536C16.3417 11.0488 16.6583 11.0488 16.8536 10.8536L19.5 8.20711L22.1464 10.8536C22.3417 11.0488 22.6583 11.0488 22.8536 10.8536C23.0488 10.6583 23.0488 10.3417 22.8536 10.1464L20.2071 7.5L22.8536 4.85355C23.0488 4.65829 23.0488 4.34171 22.8536 4.14645C22.6583 3.95118 22.3417 3.95118 22.1464 4.14645L19.5 6.79289L16.8536 4.14645Z`,fill:`currentColor`}),s(`path`,{d:`M25 22.75V12.5991C24.5572 13.0765 24.053 13.4961 23.5 13.8454V16H17.5L17.3982 16.0068C17.0322 16.0565 16.75 16.3703 16.75 16.75C16.75 18.2688 15.5188 19.5 14 19.5C12.4812 19.5 11.25 18.2688 11.25 16.75L11.2432 16.6482C11.1935 16.2822 10.8797 16 10.5 16H4.5V7.25C4.5 6.2835 5.2835 5.5 6.25 5.5H12.2696C12.4146 4.97463 12.6153 4.47237 12.865 4H6.25C4.45507 4 3 5.45507 3 7.25V22.75C3 24.5449 4.45507 26 6.25 26H21.75C23.5449 26 25 24.5449 25 22.75ZM4.5 22.75V17.5H9.81597L9.85751 17.7041C10.2905 19.5919 11.9808 21 14 21L14.215 20.9947C16.2095 20.8953 17.842 19.4209 18.184 17.5H23.5V22.75C23.5 23.7165 22.7165 24.5 21.75 24.5H6.25C5.2835 24.5 4.5 23.7165 4.5 22.75Z`,fill:`currentColor`})],-1)})()}}),Pe=S(`empty`,`
 display: flex;
 flex-direction: column;
 align-items: center;
 font-size: var(--n-font-size);
`,[G(`icon`,`
 width: var(--n-icon-size);
 height: var(--n-icon-size);
 font-size: var(--n-icon-size);
 line-height: var(--n-icon-size);
 color: var(--n-icon-color);
 transition:
 color .3s var(--n-bezier);
 `,[j(`+`,[G(`description`,`
 margin-top: 8px;
 `)])]),G(`description`,`
 transition: color .3s var(--n-bezier);
 color: var(--n-text-color);
 `),G(`extra`,`
 text-align: center;
 transition: color .3s var(--n-bezier);
 margin-top: 12px;
 color: var(--n-extra-text-color);
 `)]),Fe={...D.props,description:String,showDescription:{type:Boolean,default:!0},showIcon:{type:Boolean,default:!0},size:{type:String,default:`medium`},renderIcon:Function},Ie=g({name:`Empty`,props:Fe,slots:Object,setup(e){let{mergedClsPrefixRef:t,inlineThemeDisabled:r,mergedComponentPropsRef:i}=ne(e),a=D(`Empty`,`-empty`,Pe,Me,e,t),{localeRef:o}=J(`Empty`),s=n(()=>e.description??i?.value?.Empty?.description),c=n(()=>i?.value?.Empty?.renderIcon||(()=>(m(),x(Ne)))),l=n(()=>{let{size:t}=e,{common:{cubicBezierEaseInOut:n},self:{[B(`iconSize`,t)]:r,[B(`fontSize`,t)]:i,textColor:o,iconColor:s,extraTextColor:c}}=a.value;return{"--n-icon-size":r,"--n-font-size":i,"--n-bezier":n,"--n-text-color":o,"--n-icon-color":s,"--n-extra-text-color":c}}),u=r?P(`empty`,n(()=>{let t=``,{size:n}=e;return t+=n[0],t}),l,e):void 0;return{mergedClsPrefix:t,mergedRenderIcon:c,localizedDescription:n(()=>s.value||o.value.description),cssVars:r?void 0:l,themeClass:u?.themeClass,onRender:u?.onRender}},render(){let{$slots:e,mergedClsPrefix:t,onRender:n}=this;return n?.(),m(),c(`div`,{class:L([`${t}-empty`,this.themeClass]),style:_(this.cssVars)},[this.showIcon?(m(),c(`div`,{key:0,class:L(`${t}-empty__icon`)},[e.icon?(m(),c(i,{key:0},[H(()=>e.icon())],64)):(m(),x(ae,{key:1,clsPrefix:t},{default:this.mergedRenderIcon},1032,[`clsPrefix`]))],2)):H(()=>null),this.showDescription?(m(),c(`div`,{key:2,class:L(`${t}-empty__description`)},[e.default?(m(),c(i,{key:0},[H(()=>e.default())],64)):(m(),c(i,{key:1},[H(()=>this.localizedDescription)],64))],2)):H(()=>null),e.extra?(m(),c(`div`,{key:4,class:L(`${t}-empty__extra`)},[H(()=>e.extra())],2)):H(()=>null)],6)}}),Le={height:`calc(var(--n-option-height) * 7.6)`,paddingTiny:`4px 0`,paddingSmall:`4px 0`,paddingMedium:`4px 0`,paddingLarge:`4px 0`,paddingHuge:`4px 0`,optionPaddingTiny:`0 12px`,optionPaddingSmall:`0 12px`,optionPaddingMedium:`0 12px`,optionPaddingLarge:`0 12px`,optionPaddingHuge:`0 12px`,loadingSize:`18px`};function Re(e){let{borderRadius:t,popoverColor:n,textColor3:r,dividerColor:i,textColor2:a,primaryColorPressed:o,textColorDisabled:s,primaryColor:c,opacityDisabled:l,hoverColor:u,fontSizeTiny:d,fontSizeSmall:f,fontSizeMedium:p,fontSizeLarge:m,fontSizeHuge:h,heightTiny:g,heightSmall:_,heightMedium:v,heightLarge:y,heightHuge:b}=e;return{...Le,optionFontSizeTiny:d,optionFontSizeSmall:f,optionFontSizeMedium:p,optionFontSizeLarge:m,optionFontSizeHuge:h,optionHeightTiny:g,optionHeightSmall:_,optionHeightMedium:v,optionHeightLarge:y,optionHeightHuge:b,borderRadius:t,color:n,groupHeaderTextColor:r,actionDividerColor:i,optionTextColor:a,optionTextColorPressed:o,optionTextColorDisabled:s,optionTextColorActive:c,optionOpacityDisabled:l,optionCheckColor:c,optionColorPending:u,optionColorActive:`rgba(0, 0, 0, 0)`,optionColorActivePending:u,actionTextColor:a,loadingColor:c}}var ze=F({name:`InternalSelectMenu`,common:I,peers:{Scrollbar:ce,Empty:Me},self:Re}),$=`v-hidden`,Be=Ce(`[v-hidden]`,{display:`none!important`}),Ve=g({name:`Overflow`,props:{getCounter:Function,getTail:Function,updateCounter:Function,onUpdateCount:Function,onUpdateOverflow:Function},setup(e,{slots:t}){let n=a(null),r=a(null);function i(i){let{value:a}=n,{getCounter:o,getTail:s}=e,c;if(c=o===void 0?r.value:o(),!a||!c)return;c.hasAttribute($)&&c.removeAttribute($);let{children:l}=a;if(i.showAllItemsBeforeCalculate)for(let e of l)e.hasAttribute($)&&e.removeAttribute($);let u=a.offsetWidth,d=[],f=t.tail?s?.():null,p=f?f.offsetWidth:0,m=!1,h=a.children.length-+!!t.tail;for(let t=0;t<h-1;++t){if(t<0)continue;let n=l[t];if(m){n.hasAttribute($)||n.setAttribute($,``);continue}n.hasAttribute($)&&n.removeAttribute($);let r=n.offsetWidth;if(p+=r,d[t]=r,p>u){let{updateCounter:n}=e;for(let r=t;r>=0;--r){let i=h-1-r;n===void 0?c.textContent=`${i}`:n(i);let a=c.offsetWidth;if(p-=d[r],p+a<=u||r===0){m=!0,t=r-1,f&&(t===-1?(f.style.maxWidth=`${u-a}px`,f.style.boxSizing=`border-box`):f.style.maxWidth=``);let{onUpdateCount:n}=e;n&&n(i);break}}}}let{onUpdateOverflow:g}=e;m?g!==void 0&&g(!0):(g!==void 0&&g(!1),c.setAttribute($,``))}let o=ee();return Be.mount({id:`vueuc/overflow`,head:!0,anchorMetaName:Se,ssr:o}),h(()=>i({showAllItemsBeforeCalculate:!1})),{selfRef:n,counterRef:r,sync:i}},render(){let{$slots:e}=this;return v(()=>this.sync({showAllItemsBeforeCalculate:!1})),l(`div`,{class:`v-overflow`,ref:`selfRef`},[f(e,`default`),e.counter?e.counter():l(`span`,{style:{display:`inline-block`},ref:`counterRef`}),e.tail?e.tail():null])}}),He={closeIconSizeTiny:`12px`,closeIconSizeSmall:`12px`,closeIconSizeMedium:`14px`,closeIconSizeLarge:`14px`,closeSizeTiny:`16px`,closeSizeSmall:`16px`,closeSizeMedium:`18px`,closeSizeLarge:`18px`,padding:`0 7px`,closeMargin:`0 0 0 4px`};function Ue(e){let{textColor2:t,primaryColorHover:n,primaryColorPressed:r,primaryColor:i,infoColor:a,successColor:o,warningColor:s,errorColor:c,baseColor:l,borderColor:u,opacityDisabled:d,tagColor:f,closeIconColor:p,closeIconColorHover:m,closeIconColorPressed:h,borderRadiusSmall:g,fontSizeMini:_,fontSizeTiny:v,fontSizeSmall:y,fontSizeMedium:b,heightMini:x,heightTiny:S,heightSmall:C,heightMedium:w,closeColorHover:T,closeColorPressed:D,buttonColor2Hover:O,buttonColor2Pressed:k,fontWeightStrong:A}=e;return{...He,closeBorderRadius:g,heightTiny:x,heightSmall:S,heightMedium:C,heightLarge:w,borderRadius:g,opacityDisabled:d,fontSizeTiny:_,fontSizeSmall:v,fontSizeMedium:y,fontSizeLarge:b,fontWeightStrong:A,textColorCheckable:t,textColorHoverCheckable:t,textColorPressedCheckable:t,textColorChecked:l,colorCheckable:`#0000`,colorHoverCheckable:O,colorPressedCheckable:k,colorChecked:i,colorCheckedHover:n,colorCheckedPressed:r,border:`1px solid ${u}`,textColor:t,color:f,colorBordered:`rgb(250, 250, 252)`,closeIconColor:p,closeIconColorHover:m,closeIconColorPressed:h,closeColorHover:T,closeColorPressed:D,borderPrimary:`1px solid ${E(i,{alpha:.3})}`,textColorPrimary:i,colorPrimary:E(i,{alpha:.12}),colorBorderedPrimary:E(i,{alpha:.1}),closeIconColorPrimary:i,closeIconColorHoverPrimary:i,closeIconColorPressedPrimary:i,closeColorHoverPrimary:E(i,{alpha:.12}),closeColorPressedPrimary:E(i,{alpha:.18}),borderInfo:`1px solid ${E(a,{alpha:.3})}`,textColorInfo:a,colorInfo:E(a,{alpha:.12}),colorBorderedInfo:E(a,{alpha:.1}),closeIconColorInfo:a,closeIconColorHoverInfo:a,closeIconColorPressedInfo:a,closeColorHoverInfo:E(a,{alpha:.12}),closeColorPressedInfo:E(a,{alpha:.18}),borderSuccess:`1px solid ${E(o,{alpha:.3})}`,textColorSuccess:o,colorSuccess:E(o,{alpha:.12}),colorBorderedSuccess:E(o,{alpha:.1}),closeIconColorSuccess:o,closeIconColorHoverSuccess:o,closeIconColorPressedSuccess:o,closeColorHoverSuccess:E(o,{alpha:.12}),closeColorPressedSuccess:E(o,{alpha:.18}),borderWarning:`1px solid ${E(s,{alpha:.35})}`,textColorWarning:s,colorWarning:E(s,{alpha:.15}),colorBorderedWarning:E(s,{alpha:.12}),closeIconColorWarning:s,closeIconColorHoverWarning:s,closeIconColorPressedWarning:s,closeColorHoverWarning:E(s,{alpha:.12}),closeColorPressedWarning:E(s,{alpha:.18}),borderError:`1px solid ${E(c,{alpha:.23})}`,textColorError:c,colorError:E(c,{alpha:.1}),colorBorderedError:E(c,{alpha:.08}),closeIconColorError:c,closeIconColorHoverError:c,closeIconColorPressedError:c,closeColorHoverError:E(c,{alpha:.12}),closeColorPressedError:E(c,{alpha:.18})}}var We={name:`Tag`,common:I,self:Ue},Ge={color:Object,type:{type:String,default:`default`},round:Boolean,size:String,closable:Boolean,disabled:{type:Boolean,default:void 0}},Ke=S(`tag`,`
 --n-close-margin: var(--n-close-margin-top) var(--n-close-margin-right) var(--n-close-margin-bottom) var(--n-close-margin-left);
 white-space: nowrap;
 position: relative;
 box-sizing: border-box;
 cursor: default;
 display: inline-flex;
 align-items: center;
 flex-wrap: nowrap;
 padding: var(--n-padding);
 border-radius: var(--n-border-radius);
 color: var(--n-text-color);
 background-color: var(--n-color);
 transition: 
 border-color .3s var(--n-bezier),
 background-color .3s var(--n-bezier),
 color .3s var(--n-bezier),
 box-shadow .3s var(--n-bezier),
 opacity .3s var(--n-bezier);
 line-height: 1;
 height: var(--n-height);
 font-size: var(--n-font-size);
`,[U(`strong`,`
 font-weight: var(--n-font-weight-strong);
 `),G(`border`,`
 pointer-events: none;
 position: absolute;
 left: 0;
 right: 0;
 top: 0;
 bottom: 0;
 border-radius: inherit;
 border: var(--n-border);
 transition: border-color .3s var(--n-bezier);
 `),G(`icon`,`
 display: flex;
 margin: 0 4px 0 0;
 color: var(--n-text-color);
 transition: color .3s var(--n-bezier);
 font-size: var(--n-avatar-size-override);
 `),G(`avatar`,`
 display: flex;
 margin: 0 6px 0 0;
 `),G(`close`,`
 margin: var(--n-close-margin);
 transition:
 background-color .3s var(--n-bezier),
 color .3s var(--n-bezier);
 `),U(`round`,`
 padding: 0 calc(var(--n-height) / 3);
 border-radius: calc(var(--n-height) / 2);
 `,[G(`icon`,`
 margin: 0 4px 0 calc((var(--n-height) - 8px) / -2);
 `),G(`avatar`,`
 margin: 0 6px 0 calc((var(--n-height) - 8px) / -2);
 `),U(`closable`,`
 padding: 0 calc(var(--n-height) / 4) 0 calc(var(--n-height) / 3);
 `)]),U(`icon, avatar`,[U(`round`,`
 padding: 0 calc(var(--n-height) / 3) 0 calc(var(--n-height) / 2);
 `)]),U(`disabled`,`
 cursor: not-allowed !important;
 opacity: var(--n-opacity-disabled);
 `),U(`checkable`,`
 cursor: pointer;
 box-shadow: none;
 color: var(--n-text-color-checkable);
 background-color: var(--n-color-checkable);
 `,[W(`disabled`,[j(`&:hover`,`background-color: var(--n-color-hover-checkable);`,[W(`checked`,`color: var(--n-text-color-hover-checkable);`)]),j(`&:active`,`background-color: var(--n-color-pressed-checkable);`,[W(`checked`,`color: var(--n-text-color-pressed-checkable);`)])]),U(`checked`,`
 color: var(--n-text-color-checked);
 background-color: var(--n-color-checked);
 `,[W(`disabled`,[j(`&:hover`,`background-color: var(--n-color-checked-hover);`),j(`&:active`,`background-color: var(--n-color-checked-pressed);`)])])])]),qe=[`onClick`,`onMouseenter`,`onMouseleave`],Je={...D.props,...Ge,bordered:{type:Boolean,default:void 0},checked:Boolean,checkable:Boolean,strong:Boolean,triggerClickOnClose:Boolean,onClose:[Array,Function],onMouseenter:Function,onMouseleave:Function,"onUpdate:checked":Function,onUpdateChecked:Function,internalCloseFocusable:{type:Boolean,default:!0},internalCloseIsButtonTag:{type:Boolean,default:!0},onCheckedChange:Function},Ye=N(`n-tag`),Xe=g({name:`Tag`,props:Je,slots:Object,setup(e){let t=a(null),{mergedBorderedRef:i,mergedClsPrefixRef:o,inlineThemeDisabled:s,mergedRtlRef:c,mergedComponentPropsRef:l}=ne(e),u=n(()=>e.size||l?.value?.Tag?.size||`medium`),d=D(`Tag`,`-tag`,Ke,We,e,o);y(Ye,{roundRef:r(e,`round`)});function f(){if(!e.disabled&&e.checkable){let{checked:t,onCheckedChange:n,onUpdateChecked:r,"onUpdate:checked":i}=e;r&&r(!t),i&&i(!t),n&&n(!t)}}function p(t){if(e.triggerClickOnClose||t.stopPropagation(),!e.disabled){let{onClose:n}=e;n&&M(n,t)}}let m={setTextContent(e){let{value:n}=t;n&&(n.textContent=e)}},h=te(`Tag`,c,o),g=n(()=>{let{type:t,color:{color:n,textColor:r}={}}=e,a=u.value,{common:{cubicBezierEaseInOut:o},self:{padding:s,closeMargin:c,borderRadius:l,opacityDisabled:f,textColorCheckable:p,textColorHoverCheckable:m,textColorPressedCheckable:h,textColorChecked:g,colorCheckable:_,colorHoverCheckable:v,colorPressedCheckable:y,colorChecked:b,colorCheckedHover:x,colorCheckedPressed:S,closeBorderRadius:C,fontWeightStrong:w,[B(`colorBordered`,t)]:T,[B(`closeSize`,a)]:E,[B(`closeIconSize`,a)]:D,[B(`fontSize`,a)]:O,[B(`height`,a)]:k,[B(`color`,t)]:A,[B(`textColor`,t)]:j,[B(`border`,t)]:M,[B(`closeIconColor`,t)]:N,[B(`closeIconColorHover`,t)]:P,[B(`closeIconColorPressed`,t)]:F,[B(`closeColorHover`,t)]:I,[B(`closeColorPressed`,t)]:L}}=d.value,R=Q(c);return{"--n-font-weight-strong":w,"--n-avatar-size-override":`calc(${k} - 8px)`,"--n-bezier":o,"--n-border-radius":l,"--n-border":M,"--n-close-icon-size":D,"--n-close-color-pressed":L,"--n-close-color-hover":I,"--n-close-border-radius":C,"--n-close-icon-color":N,"--n-close-icon-color-hover":P,"--n-close-icon-color-pressed":F,"--n-close-icon-color-disabled":N,"--n-close-margin-top":R.top,"--n-close-margin-right":R.right,"--n-close-margin-bottom":R.bottom,"--n-close-margin-left":R.left,"--n-close-size":E,"--n-color":n||(i.value?T:A),"--n-color-checkable":_,"--n-color-checked":b,"--n-color-checked-hover":x,"--n-color-checked-pressed":S,"--n-color-hover-checkable":v,"--n-color-pressed-checkable":y,"--n-font-size":O,"--n-height":k,"--n-opacity-disabled":f,"--n-padding":s,"--n-text-color":r||j,"--n-text-color-checkable":p,"--n-text-color-checked":g,"--n-text-color-hover-checkable":m,"--n-text-color-pressed-checkable":h}}),_=s?P(`tag`,n(()=>{let t=``,{type:n,color:{color:r,textColor:a}={}}=e;return t+=n[0],t+=u.value[0],r&&(t+=`a${C(r)}`),a&&(t+=`b${C(a)}`),i.value&&(t+=`c`),t}),g,e):void 0;return{...m,rtlEnabled:h,mergedClsPrefix:o,contentRef:t,mergedBordered:i,handleClick:f,handleCloseClick:p,cssVars:s?void 0:g,themeClass:_?.themeClass,onRender:_?.onRender}},render(){let{mergedClsPrefix:e,rtlEnabled:t,closable:n,color:{borderColor:r}={},round:i,onRender:a,$slots:o}=this;a?.();let l=O(o.avatar,t=>t&&(m(),c(`div`,{class:L(`${e}-tag__avatar`)},[H(()=>t)],2))),u=O(o.icon,t=>t&&(m(),c(`div`,{class:L(`${e}-tag__icon`)},[H(()=>t)],2)));return m(),c(`div`,{class:L([`${e}-tag`,this.themeClass,{[`${e}-tag--rtl`]:t,[`${e}-tag--strong`]:this.strong,[`${e}-tag--disabled`]:this.disabled,[`${e}-tag--checkable`]:this.checkable,[`${e}-tag--checked`]:this.checkable&&this.checked,[`${e}-tag--round`]:i,[`${e}-tag--avatar`]:l,[`${e}-tag--icon`]:u,[`${e}-tag--closable`]:n}]),style:_(this.cssVars),onClick:this.handleClick,onMouseenter:this.onMouseenter,onMouseleave:this.onMouseleave},[H(()=>u||l),s(`span`,{class:L(`${e}-tag__content`),ref:`contentRef`},[H(()=>this.$slots.default?.())],2),!this.checkable&&n?(m(),x(ke,{key:0,clsPrefix:e,class:L(`${e}-tag__close`),disabled:this.disabled,onClick:this.handleCloseClick,focusable:this.internalCloseFocusable,round:i,isButtonTag:this.internalCloseIsButtonTag,absolute:!0},null,8,[`clsPrefix`,`class`,`disabled`,`onClick`,`focusable`,`round`,`isButtonTag`])):H(()=>null),!this.checkable&&this.mergedBordered?(m(),c(`div`,{key:2,class:L(`${e}-tag__border`),style:_({borderColor:r})},null,6)):H(()=>null)],46,qe)}}),Ze={paddingSingle:`0 26px 0 12px`,paddingMultiple:`3px 26px 0 12px`,clearSize:`16px`,arrowSize:`16px`};function Qe(e){switch(typeof e){case`string`:return e||void 0;case`number`:return String(e);default:return}}function $e(e,t){t&&(h(()=>{let{value:n}=e;n&&se.registerHandler(n,t)}),b(e,(e,t)=>{t&&se.unregisterHandler(t)},{deep:!1}),p(()=>{let{value:t}=e;t&&se.unregisterHandler(t)}))}var et=g({name:`NBaseSelectGroupHeader`,props:{clsPrefix:{type:String,required:!0},tmNode:{type:Object,required:!0}},setup(){let{renderLabelRef:e,renderOptionRef:t,labelFieldRef:n,nodePropsRef:r}=o(ye);return{labelField:n,nodeProps:r,renderLabel:e,renderOption:t}},render(){let{clsPrefix:e,renderLabel:t,renderOption:n,nodeProps:r,tmNode:{rawNode:i}}=this,a=r?.(i),o=t?t(i,!1):Oe(i[this.labelField],i,!1),s=(m(),c(`div`,d(a,{class:[`${e}-base-select-group-header`,a?.class]}),[H(()=>o)],16));return i.render?i.render({node:s,option:i}):n?n({node:s,option:i,selected:!1}):s}});function tt(e){let t=e.filter(e=>e!==void 0);if(t.length!==0)return t.length===1?t[0]:t=>{e.forEach(e=>{e&&e(t)})}}var nt=g({name:`Checkmark`,render(){return(()=>{let e=K(`3c84eac8ae4e1f96`);return e[0]||=s(`svg`,{xmlns:`http://www.w3.org/2000/svg`,viewBox:`0 0 16 16`},[s(`g`,{fill:`none`},[s(`path`,{d:`M14.046 3.486a.75.75 0 0 1-.032 1.06l-7.93 7.474a.85.85 0 0 1-1.188-.022l-2.68-2.72a.75.75 0 1 1 1.068-1.053l2.234 2.267l7.468-7.038a.75.75 0 0 1 1.06.032z`,fill:`currentColor`})])],-1)})()}}),rt=[`onClick`,`onMouseenter`,`onMousemove`];function it(e,t){return m(),x(V,{name:`fade-in-scale-up-transition`},{default:()=>e?(m(),x(ae,{key:1,clsPrefix:t,class:L(`${t}-base-select-option__check`)},{default:()=>l(nt)},1032,[`clsPrefix`,`class`])):null},1024)}var at=g({name:`NBaseSelectOption`,props:{clsPrefix:{type:String,required:!0},tmNode:{type:Object,required:!0}},setup(e){let{valueRef:t,pendingTmNodeRef:n,multipleRef:r,valueSetRef:i,renderLabelRef:a,renderOptionRef:s,labelFieldRef:c,valueFieldRef:l,showCheckmarkRef:u,nodePropsRef:d,handleOptionClick:f,handleOptionMouseEnter:p}=o(ye),m=w(()=>{let{value:t}=n;return t?e.tmNode.key===t.key:!1});function h(t){let{tmNode:n}=e;n.disabled||f(t,n)}function g(t){let{tmNode:n}=e;n.disabled||p(t,n)}function _(t){let{tmNode:n}=e,{value:r}=m;n.disabled||r||p(t,n)}return{multiple:r,isGrouped:w(()=>{let{tmNode:t}=e,{parent:n}=t;return n&&n.rawNode.type===`group`}),showCheckmark:u,nodeProps:d,isPending:m,isSelected:w(()=>{let{value:n}=t,{value:a}=r;if(n===null)return!1;let o=e.tmNode.rawNode[l.value];if(a){let{value:e}=i;return e.has(o)}return n===o}),labelField:c,renderLabel:a,renderOption:s,handleMouseMove:_,handleMouseEnter:g,handleClick:h}},render(){let{clsPrefix:e,tmNode:{rawNode:t},isSelected:n,isPending:r,isGrouped:i,showCheckmark:a,nodeProps:o,renderOption:l,renderLabel:u,handleClick:f,handleMouseEnter:p,handleMouseMove:h}=this,g=it(n,e),_=u?[u(t,n),a&&g]:[Oe(t[this.labelField],t,n),a&&g],v=o?.(t),y=(m(),c(`div`,d(v,{class:[`${e}-base-select-option`,t.class,v?.class,{[`${e}-base-select-option--disabled`]:t.disabled,[`${e}-base-select-option--selected`]:n,[`${e}-base-select-option--grouped`]:i,[`${e}-base-select-option--pending`]:r,[`${e}-base-select-option--show-checkmark`]:a}],style:[v?.style||``,t.style||``],onClick:tt([f,v?.onClick]),onMouseenter:tt([p,v?.onMouseenter]),onMousemove:tt([h,v?.onMousemove])}),[s(`div`,{class:L(`${e}-base-select-option__content`)},[H(()=>_)],2)],16,rt));return t.render?t.render({node:y,option:t,selected:n}):l?l({node:y,option:t,selected:n}):y}}),ot=S(`base-select-menu`,`
 line-height: 1.5;
 outline: none;
 z-index: 0;
 position: relative;
 border-radius: var(--n-border-radius);
 transition:
 background-color .3s var(--n-bezier),
 box-shadow .3s var(--n-bezier);
 background-color: var(--n-color);
`,[S(`scrollbar`,`
 max-height: var(--n-height);
 `),S(`virtual-list`,`
 max-height: var(--n-height);
 `),S(`base-select-option`,`
 min-height: var(--n-option-height);
 font-size: var(--n-option-font-size);
 display: flex;
 align-items: center;
 `,[G(`content`,`
 z-index: 1;
 white-space: nowrap;
 text-overflow: ellipsis;
 overflow: hidden;
 `)]),S(`base-select-group-header`,`
 min-height: var(--n-option-height);
 font-size: .93em;
 display: flex;
 align-items: center;
 `),S(`base-select-menu-option-wrapper`,`
 position: relative;
 width: 100%;
 `),G(`loading, empty`,`
 display: flex;
 padding: 12px 32px;
 flex: 1;
 justify-content: center;
 `),G(`loading`,`
 color: var(--n-loading-color);
 font-size: var(--n-loading-size);
 `),G(`header`,`
 padding: 8px var(--n-option-padding-left);
 font-size: var(--n-option-font-size);
 transition: 
 color .3s var(--n-bezier),
 border-color .3s var(--n-bezier);
 border-bottom: 1px solid var(--n-action-divider-color);
 color: var(--n-action-text-color);
 `),G(`action`,`
 padding: 8px var(--n-option-padding-left);
 font-size: var(--n-option-font-size);
 transition: 
 color .3s var(--n-bezier),
 border-color .3s var(--n-bezier);
 border-top: 1px solid var(--n-action-divider-color);
 color: var(--n-action-text-color);
 `),S(`base-select-group-header`,`
 position: relative;
 cursor: default;
 padding: var(--n-option-padding);
 color: var(--n-group-header-text-color);
 `),S(`base-select-option`,`
 cursor: pointer;
 position: relative;
 padding: var(--n-option-padding);
 transition:
 color .3s var(--n-bezier),
 opacity .3s var(--n-bezier);
 box-sizing: border-box;
 color: var(--n-option-text-color);
 opacity: 1;
 `,[U(`show-checkmark`,`
 padding-right: calc(var(--n-option-padding-right) + 20px);
 `),j(`&::before`,`
 content: "";
 position: absolute;
 left: 4px;
 right: 4px;
 top: 0;
 bottom: 0;
 border-radius: var(--n-border-radius);
 transition: background-color .3s var(--n-bezier);
 `),j(`&:active`,`
 color: var(--n-option-text-color-pressed);
 `),U(`grouped`,`
 padding-left: calc(var(--n-option-padding-left) * 1.5);
 `),U(`pending`,[j(`&::before`,`
 background-color: var(--n-option-color-pending);
 `)]),U(`selected`,`
 color: var(--n-option-text-color-active);
 `,[j(`&::before`,`
 background-color: var(--n-option-color-active);
 `),U(`pending`,[j(`&::before`,`
 background-color: var(--n-option-color-active-pending);
 `)])]),U(`disabled`,`
 cursor: not-allowed;
 `,[W(`selected`,`
 color: var(--n-option-text-color-disabled);
 `),U(`selected`,`
 opacity: var(--n-option-opacity-disabled);
 `)]),G(`check`,`
 font-size: 16px;
 position: absolute;
 right: calc(var(--n-option-padding-right) - 4px);
 top: calc(50% - 7px);
 color: var(--n-option-check-color);
 transition: color .3s var(--n-bezier);
 `,[Z({enterScale:`0.5`})])])]),st=[`tabindex`,`onFocusin`,`onFocusout`,`onKeyup`,`onKeydown`,`onMousedown`,`onMouseenter`,`onMouseleave`],ct=g({name:`InternalSelectMenu`,props:{...D.props,clsPrefix:{type:String,required:!0},scrollable:{type:Boolean,default:!0},treeMate:{type:Object,required:!0},multiple:Boolean,size:{type:String,default:`medium`},value:{type:[String,Number,Array],default:null},autoPending:Boolean,virtualScroll:{type:Boolean,default:!0},show:{type:Boolean,default:!0},labelField:{type:String,default:`label`},valueField:{type:String,default:`value`},loading:Boolean,focusable:Boolean,renderLabel:Function,renderOption:Function,nodeProps:Function,showCheckmark:{type:Boolean,default:!0},onMousedown:Function,onScroll:Function,onFocus:Function,onBlur:Function,onKeyup:Function,onKeydown:Function,onTabOut:Function,onMouseenter:Function,onMouseleave:Function,onResize:Function,resetMenuOnOptionsChange:{type:Boolean,default:!0},inlineThemeDisabled:Boolean,scrollbarProps:Object,onToggle:Function},setup(e){let{mergedClsPrefixRef:t,mergedRtlRef:i,mergedComponentPropsRef:o}=ne(e),s=te(`InternalSelectMenu`,i,t),c=D(`InternalSelectMenu`,`-internal-select-menu`,ot,ze,e,r(e,`clsPrefix`)),l=a(null),u=a(null),d=a(null),f=n(()=>e.treeMate.getFlattenedNodes()),m=n(()=>ue(f.value)),g=a(null);function _(){let{treeMate:t}=e,n=null,{value:r}=e;r===null?n=t.getFirstAvailableNode():(n=e.multiple?t.getNode((r||[])[(r||[]).length-1]):t.getNode(r),(!n||n.disabled)&&(n=t.getFirstAvailableNode())),H(n||null)}function x(){let{value:t}=g;t&&!e.treeMate.getNode(t.key)&&(g.value=null)}let S;b(()=>e.show,t=>{t?S=b(()=>e.treeMate,()=>{e.resetMenuOnOptionsChange?(e.autoPending?_():x(),v(U)):x()},{immediate:!0}):S?.()},{immediate:!0}),p(()=>{S?.()});let C=n(()=>xe(c.value.self[B(`optionHeight`,e.size)])),w=n(()=>Q(c.value.self[B(`padding`,e.size)])),T=n(()=>e.multiple&&Array.isArray(e.value)?new Set(e.value):new Set),E=n(()=>{let e=f.value;return e&&e.length===0}),O=n(()=>o?.value?.Select?.renderEmpty);function k(t){let{onToggle:n}=e;n&&n(t)}function A(t){let{onScroll:n}=e;n&&n(t)}function j(e){d.value?.sync(),A(e)}function M(){d.value?.sync()}function N(){let{value:e}=g;return e||null}function F(e,t){t.disabled||H(t,!1)}function I(e,t){t.disabled||k(t)}function L(t){he(t,`action`)||e.onKeyup?.(t)}function R(t){he(t,`action`)||e.onKeydown?.(t)}function z(t){e.onMousedown?.(t),!e.focusable&&t.preventDefault()}function ee(){let{value:e}=g;e&&H(e.getNext({loop:!0}),!0)}function V(){let{value:e}=g;e&&H(e.getPrev({loop:!0}),!0)}function H(e,t=!1){g.value=e,t&&U()}function U(){let t=g.value;if(!t)return;let n=m.value(t.key);n!==null&&(e.virtualScroll?u.value?.scrollTo({index:n}):d.value?.scrollTo({index:n,elSize:C.value}))}function W(t){l.value?.contains(t.target)&&e.onFocus?.(t)}function G(t){l.value?.contains(t.relatedTarget)||e.onBlur?.(t)}y(ye,{handleOptionMouseEnter:F,handleOptionClick:I,valueSetRef:T,pendingTmNodeRef:g,nodePropsRef:r(e,`nodeProps`),showCheckmarkRef:r(e,`showCheckmark`),multipleRef:r(e,`multiple`),valueRef:r(e,`value`),renderLabelRef:r(e,`renderLabel`),renderOptionRef:r(e,`renderOption`),labelFieldRef:r(e,`labelField`),valueFieldRef:r(e,`valueField`)}),y(_e,l),h(()=>{let{value:e}=d;e&&e.sync()});let K=n(()=>{let{size:t}=e,{common:{cubicBezierEaseInOut:n},self:{height:r,borderRadius:i,color:a,groupHeaderTextColor:o,actionDividerColor:s,optionTextColorPressed:l,optionTextColor:u,optionTextColorDisabled:d,optionTextColorActive:f,optionOpacityDisabled:p,optionCheckColor:m,actionTextColor:h,optionColorPending:g,optionColorActive:_,loadingColor:v,loadingSize:y,optionColorActivePending:b,[B(`optionFontSize`,t)]:x,[B(`optionHeight`,t)]:S,[B(`optionPadding`,t)]:C}}=c.value;return{"--n-height":r,"--n-action-divider-color":s,"--n-action-text-color":h,"--n-bezier":n,"--n-border-radius":i,"--n-color":a,"--n-option-font-size":x,"--n-group-header-text-color":o,"--n-option-check-color":m,"--n-option-color-pending":g,"--n-option-color-active":_,"--n-option-color-active-pending":b,"--n-option-height":S,"--n-option-opacity-disabled":p,"--n-option-text-color":u,"--n-option-text-color-active":f,"--n-option-text-color-disabled":d,"--n-option-text-color-pressed":l,"--n-option-padding":C,"--n-option-padding-left":Q(C,`left`),"--n-option-padding-right":Q(C,`right`),"--n-loading-color":v,"--n-loading-size":y}}),{inlineThemeDisabled:q}=e,J=q?P(`internal-select-menu`,n(()=>e.size[0]),K,e):void 0,re={selfRef:l,next:ee,prev:V,getPendingTmNode:N};return $e(l,e.onResize),{mergedTheme:c,mergedClsPrefix:t,rtlEnabled:s,virtualListRef:u,scrollbarRef:d,itemSize:C,padding:w,flattenedNodes:f,empty:E,mergedRenderEmpty:O,virtualListContainer(){let{value:e}=u;return e?.listElRef},virtualListContent(){let{value:e}=u;return e?.itemsElRef},doScroll:A,handleFocusin:W,handleFocusout:G,handleKeyUp:L,handleKeyDown:R,handleMouseDown:z,handleVirtualListResize:M,handleVirtualListScroll:j,cssVars:q?void 0:K,themeClass:J?.themeClass,onRender:J?.onRender,...re}},render(){let{$slots:e,virtualScroll:t,clsPrefix:n,mergedTheme:r,themeClass:a,onRender:o}=this;return o?.(),m(),c(`div`,{ref:`selfRef`,tabindex:this.focusable?0:-1,class:L([`${n}-base-select-menu`,`${n}-base-select-menu--${this.size}-size`,this.rtlEnabled&&`${n}-base-select-menu--rtl`,a,this.multiple&&`${n}-base-select-menu--multiple`]),style:_(this.cssVars),onFocusin:this.handleFocusin,onFocusout:this.handleFocusout,onKeyup:this.handleKeyUp,onKeydown:this.handleKeyDown,onMousedown:this.handleMouseDown,onMouseenter:this.onMouseenter,onMouseleave:this.onMouseleave},[H(()=>O(e.header,e=>e&&(m(),c(`div`,{class:L(`${n}-base-select-menu__header`),"data-header":!0,key:`header`},[H(()=>e)],2)))),this.loading?(m(),c(`div`,{key:0,class:L(`${n}-base-select-menu__loading`)},[(m(),x(T,{clsPrefix:n,strokeWidth:20},null,8,[`clsPrefix`]))],2)):(m(),c(i,{key:1},[this.empty?(m(),c(`div`,{key:1,class:L(`${n}-base-select-menu__empty`),"data-empty":!0},[H(()=>A(e.empty,()=>[this.mergedRenderEmpty?.()||(m(),x(Ie,{theme:r.peers.Empty,themeOverrides:r.peerOverrides.Empty,size:this.size},null,8,[`theme`,`themeOverrides`,`size`]))]))],2)):(m(),x(oe,d({key:0,ref:`scrollbarRef`,theme:r.peers.Scrollbar,themeOverrides:r.peerOverrides.Scrollbar,scrollable:this.scrollable,container:t?this.virtualListContainer:void 0,content:t?this.virtualListContent:void 0,onScroll:t?void 0:this.doScroll},this.scrollbarProps),{default:()=>t?(m(),x(Ee,{key:1,ref:`virtualListRef`,class:L(`${n}-virtual-list`),items:this.flattenedNodes,itemSize:this.itemSize,showScrollbar:!1,paddingTop:this.padding.top,paddingBottom:this.padding.bottom,onResize:this.handleVirtualListResize,onScroll:this.handleVirtualListScroll,itemResizable:!0},{default:({item:e})=>e.isGroup?(m(),x(et,{key:e.key,clsPrefix:n,tmNode:e},null,8,[`clsPrefix`,`tmNode`])):e.ignored?null:(m(),x(at,{clsPrefix:n,key:e.key,tmNode:e},null,8,[`clsPrefix`,`tmNode`]))},1032,[`class`,`items`,`itemSize`,`paddingTop`,`paddingBottom`,`onResize`,`onScroll`])):(m(),c(`div`,{key:4,class:L(`${n}-base-select-menu-option-wrapper`),style:_({paddingTop:this.padding.top,paddingBottom:this.padding.bottom})},[H(()=>this.flattenedNodes.map(e=>e.isGroup?(m(),x(et,{key:e.key,clsPrefix:n,tmNode:e},null,8,[`clsPrefix`,`tmNode`])):(m(),x(at,{clsPrefix:n,key:e.key,tmNode:e},null,8,[`clsPrefix`,`tmNode`]))))],6))},1040,[`theme`,`themeOverrides`,`scrollable`,`container`,`content`,`onScroll`]))],64)),H(()=>O(e.action,e=>e&&[(m(),c(`div`,{class:L(`${n}-base-select-menu__action`),"data-action":!0,key:`action`},[H(()=>e)],2)),(m(),x(De,{onFocus:this.onTabOut,key:`focus-detector`},null,8,[`onFocus`]))]))],46,st)}});function lt(e){return e.type===`group`}function ut(e){return e.type===`ignored`}function dt(e,t){try{return!!(1+t.toString().toLowerCase().indexOf(e.trim().toLowerCase()))}catch{return!1}}function ft(e,t){return{getIsGroup:lt,getIgnored:ut,getKey(t){return lt(t)?t.name||t.key||`key-required`:t[e]},getChildren(e){return e[t]}}}function pt(e,t,n,r){if(!t)return e;function i(e){if(!Array.isArray(e))return[];let a=[];for(let o of e)if(lt(o)){let e=i(o[r]);e.length&&a.push(Object.assign({},o,{[r]:e}))}else if(ut(o))continue;else t(n,o)&&a.push(o);return a}return i(e)}function mt(e,t,n){let r=new Map;return e.forEach(e=>{lt(e)?e[n].forEach(e=>{r.set(e[t],e)}):r.set(e[t],e)}),r}function ht(e){let{borderRadius:t,textColor2:n,textColorDisabled:r,inputColor:i,inputColorDisabled:a,primaryColor:o,primaryColorHover:s,warningColor:c,warningColorHover:l,errorColor:u,errorColorHover:d,borderColor:f,iconColor:p,iconColorDisabled:m,clearColor:h,clearColorHover:g,clearColorPressed:_,placeholderColor:v,placeholderColorDisabled:y,fontSizeTiny:b,fontSizeSmall:x,fontSizeMedium:S,fontSizeLarge:C,heightTiny:w,heightSmall:T,heightMedium:D,heightLarge:O,fontWeight:k}=e;return{...Ze,fontSizeTiny:b,fontSizeSmall:x,fontSizeMedium:S,fontSizeLarge:C,heightTiny:w,heightSmall:T,heightMedium:D,heightLarge:O,borderRadius:t,fontWeight:k,textColor:n,textColorDisabled:r,placeholderColor:v,placeholderColorDisabled:y,color:i,colorDisabled:a,colorActive:i,border:`1px solid ${f}`,borderHover:`1px solid ${s}`,borderActive:`1px solid ${o}`,borderFocus:`1px solid ${s}`,boxShadowHover:`none`,boxShadowActive:`0 0 0 2px ${E(o,{alpha:.2})}`,boxShadowFocus:`0 0 0 2px ${E(o,{alpha:.2})}`,caretColor:o,arrowColor:p,arrowColorDisabled:m,loadingColor:o,borderWarning:`1px solid ${c}`,borderHoverWarning:`1px solid ${l}`,borderActiveWarning:`1px solid ${c}`,borderFocusWarning:`1px solid ${l}`,boxShadowHoverWarning:`none`,boxShadowActiveWarning:`0 0 0 2px ${E(c,{alpha:.2})}`,boxShadowFocusWarning:`0 0 0 2px ${E(c,{alpha:.2})}`,colorActiveWarning:i,caretColorWarning:c,borderError:`1px solid ${u}`,borderHoverError:`1px solid ${d}`,borderActiveError:`1px solid ${u}`,borderFocusError:`1px solid ${d}`,boxShadowHoverError:`none`,boxShadowActiveError:`0 0 0 2px ${E(u,{alpha:.2})}`,boxShadowFocusError:`0 0 0 2px ${E(u,{alpha:.2})}`,colorActiveError:i,caretColorError:u,clearColor:h,clearColorHover:g,clearColorPressed:_}}var gt=F({name:`InternalSelection`,common:I,peers:{Popover:de},self:ht}),_t=j([S(`base-selection`,`
 --n-padding-single: var(--n-padding-single-top) var(--n-padding-single-right) var(--n-padding-single-bottom) var(--n-padding-single-left);
 --n-padding-multiple: var(--n-padding-multiple-top) var(--n-padding-multiple-right) var(--n-padding-multiple-bottom) var(--n-padding-multiple-left);
 position: relative;
 z-index: auto;
 box-shadow: none;
 width: 100%;
 max-width: 100%;
 display: inline-block;
 vertical-align: bottom;
 border-radius: var(--n-border-radius);
 min-height: var(--n-height);
 line-height: 1.5;
 font-size: var(--n-font-size);
 `,[S(`base-loading`,`
 color: var(--n-loading-color);
 `),S(`base-selection-tags`,`min-height: var(--n-height);`),G(`border, state-border`,`
 position: absolute;
 left: 0;
 right: 0;
 top: 0;
 bottom: 0;
 pointer-events: none;
 border: var(--n-border);
 border-radius: inherit;
 transition:
 box-shadow .3s var(--n-bezier),
 border-color .3s var(--n-bezier);
 `),G(`state-border`,`
 z-index: 1;
 border-color: #0000;
 `),S(`base-suffix`,`
 cursor: pointer;
 position: absolute;
 top: 50%;
 transform: translateY(-50%);
 right: 10px;
 `,[G(`arrow`,`
 font-size: var(--n-arrow-size);
 color: var(--n-arrow-color);
 transition: color .3s var(--n-bezier);
 `)]),S(`base-selection-overlay`,`
 display: flex;
 align-items: center;
 white-space: nowrap;
 pointer-events: none;
 position: absolute;
 top: 0;
 right: 0;
 bottom: 0;
 left: 0;
 padding: var(--n-padding-single);
 transition: color .3s var(--n-bezier);
 `,[G(`wrapper`,`
 flex-basis: 0;
 flex-grow: 1;
 overflow: hidden;
 text-overflow: ellipsis;
 `)]),S(`base-selection-placeholder`,`
 color: var(--n-placeholder-color);
 `,[G(`inner`,`
 max-width: 100%;
 overflow: hidden;
 `)]),S(`base-selection-tags`,`
 cursor: pointer;
 outline: none;
 box-sizing: border-box;
 position: relative;
 z-index: auto;
 display: flex;
 padding: var(--n-padding-multiple);
 flex-wrap: wrap;
 align-items: center;
 width: 100%;
 vertical-align: bottom;
 background-color: var(--n-color);
 border-radius: inherit;
 transition:
 color .3s var(--n-bezier),
 box-shadow .3s var(--n-bezier),
 background-color .3s var(--n-bezier);
 `),S(`base-selection-label`,`
 height: var(--n-height);
 display: inline-flex;
 width: 100%;
 vertical-align: bottom;
 cursor: pointer;
 outline: none;
 z-index: auto;
 box-sizing: border-box;
 position: relative;
 transition:
 color .3s var(--n-bezier),
 box-shadow .3s var(--n-bezier),
 background-color .3s var(--n-bezier);
 border-radius: inherit;
 background-color: var(--n-color);
 align-items: center;
 `,[S(`base-selection-input`,`
 font-size: inherit;
 line-height: inherit;
 outline: none;
 cursor: pointer;
 box-sizing: border-box;
 border:none;
 width: 100%;
 padding: var(--n-padding-single);
 background-color: #0000;
 color: var(--n-text-color);
 transition: color .3s var(--n-bezier);
 caret-color: var(--n-caret-color);
 `,[G(`content`,`
 text-overflow: ellipsis;
 overflow: hidden;
 white-space: nowrap; 
 `)]),G(`render-label`,`
 color: var(--n-text-color);
 `)]),W(`disabled`,[j(`&:hover`,[G(`state-border`,`
 box-shadow: var(--n-box-shadow-hover);
 border: var(--n-border-hover);
 `)]),U(`focus`,[G(`state-border`,`
 box-shadow: var(--n-box-shadow-focus);
 border: var(--n-border-focus);
 `)]),U(`active`,[G(`state-border`,`
 box-shadow: var(--n-box-shadow-active);
 border: var(--n-border-active);
 `),S(`base-selection-label`,`background-color: var(--n-color-active);`),S(`base-selection-tags`,`background-color: var(--n-color-active);`)])]),U(`disabled`,`cursor: not-allowed;`,[G(`arrow`,`
 color: var(--n-arrow-color-disabled);
 `),S(`base-selection-label`,`
 cursor: not-allowed;
 background-color: var(--n-color-disabled);
 `,[S(`base-selection-input`,`
 cursor: not-allowed;
 color: var(--n-text-color-disabled);
 `),G(`render-label`,`
 color: var(--n-text-color-disabled);
 `)]),S(`base-selection-tags`,`
 cursor: not-allowed;
 background-color: var(--n-color-disabled);
 `),S(`base-selection-placeholder`,`
 cursor: not-allowed;
 color: var(--n-placeholder-color-disabled);
 `)]),S(`base-selection-input-tag`,`
 height: calc(var(--n-height) - 6px);
 line-height: calc(var(--n-height) - 6px);
 outline: none;
 display: none;
 position: relative;
 margin-bottom: 3px;
 max-width: 100%;
 vertical-align: bottom;
 `,[G(`input`,`
 font-size: inherit;
 font-family: inherit;
 min-width: 1px;
 padding: 0;
 background-color: #0000;
 outline: none;
 border: none;
 max-width: 100%;
 overflow: hidden;
 width: 1em;
 line-height: inherit;
 cursor: pointer;
 color: var(--n-text-color);
 caret-color: var(--n-caret-color);
 `),G(`mirror`,`
 position: absolute;
 left: 0;
 top: 0;
 white-space: pre;
 visibility: hidden;
 user-select: none;
 -webkit-user-select: none;
 opacity: 0;
 `)]),[`warning`,`error`].map(e=>U(`${e}-status`,[G(`state-border`,`border: var(--n-border-${e});`),W(`disabled`,[j(`&:hover`,[G(`state-border`,`
 box-shadow: var(--n-box-shadow-hover-${e});
 border: var(--n-border-hover-${e});
 `)]),U(`active`,[G(`state-border`,`
 box-shadow: var(--n-box-shadow-active-${e});
 border: var(--n-border-active-${e});
 `),S(`base-selection-label`,`background-color: var(--n-color-active-${e});`),S(`base-selection-tags`,`background-color: var(--n-color-active-${e});`)]),U(`focus`,[G(`state-border`,`
 box-shadow: var(--n-box-shadow-focus-${e});
 border: var(--n-border-focus-${e});
 `)])])]))]),S(`base-selection-popover`,`
 margin-bottom: -3px;
 display: flex;
 flex-wrap: wrap;
 margin-right: -8px;
 `),S(`base-selection-tag-wrapper`,`
 max-width: 100%;
 display: inline-flex;
 padding: 0 7px 3px 0;
 `,[j(`&:last-child`,`padding-right: 0;`),S(`tag`,`
 font-size: 14px;
 max-width: 100%;
 `,[G(`content`,`
 line-height: 1.25;
 text-overflow: ellipsis;
 overflow: hidden;
 `)])])]),vt=[`disabled`,`value`,`autofocus`,`onBlur`,`onFocus`,`onKeydown`,`onInput`,`onCompositionstart`,`onCompositionend`],yt=[`tabindex`],bt=[`title`],xt=[`value`,`readonly`,`disabled`,`autofocus`,`onFocus`,`onBlur`,`onInput`,`onCompositionstart`,`onCompositionend`],St=[`tabindex`],Ct=[`onClick`,`onMouseenter`,`onMouseleave`,`onKeydown`,`onFocusin`,`onFocusout`,`onMousedown`],wt=g({name:`InternalSelection`,props:{...D.props,clsPrefix:{type:String,required:!0},bordered:{type:Boolean,default:void 0},active:Boolean,pattern:{type:String,default:``},placeholder:String,selectedOption:{type:Object,default:null},selectedOptions:{type:Array,default:null},labelField:{type:String,default:`label`},valueField:{type:String,default:`value`},multiple:Boolean,filterable:Boolean,clearable:Boolean,disabled:Boolean,size:{type:String,default:`medium`},loading:Boolean,autofocus:Boolean,showArrow:{type:Boolean,default:!0},inputProps:Object,focused:Boolean,renderTag:Function,onKeydown:Function,onClick:Function,onBlur:Function,onFocus:Function,onDeleteOption:Function,maxTagCount:[String,Number],ellipsisTagPopoverProps:Object,onClear:Function,onPatternInput:Function,onPatternFocus:Function,onPatternBlur:Function,renderLabel:Function,status:String,inlineThemeDisabled:Boolean,ignoreComposition:{type:Boolean,default:!0},onResize:Function},setup(e){let{mergedClsPrefixRef:t,mergedRtlRef:i}=ne(e),o=te(`InternalSelection`,i,t),s=a(null),c=a(null),l=a(null),d=a(null),f=a(null),p=a(null),m=a(null),g=a(null),_=a(null),y=a(null),x=a(!1),S=a(!1),C=a(!1),w=D(`InternalSelection`,`-internal-selection`,_t,gt,e,r(e,`clsPrefix`)),T=n(()=>e.clearable&&!e.disabled&&(C.value||e.active)),E=n(()=>e.selectedOption?e.renderTag?e.renderTag({option:e.selectedOption,handleClose:()=>{}}):e.renderLabel?e.renderLabel(e.selectedOption,!0):Oe(e.selectedOption[e.labelField],e.selectedOption,!0):e.placeholder),O=n(()=>{let t=e.selectedOption;if(t)return t[e.labelField]}),k=n(()=>e.multiple?!!(Array.isArray(e.selectedOptions)&&e.selectedOptions.length):e.selectedOption!==null);function A(){let{value:t}=s;if(t){let{value:n}=c;n&&(n.style.width=`${t.offsetWidth}px`,e.maxTagCount!==`responsive`&&_.value?.sync({showAllItemsBeforeCalculate:!1}))}}function j(){let{value:e}=y;e&&(e.style.display=`none`)}function M(){let{value:e}=y;e&&(e.style.display=`inline-block`)}b(r(e,`active`),e=>{e||j()}),b(r(e,`pattern`),()=>{e.multiple&&v(A)});function N(t){let{onFocus:n}=e;n&&n(t)}function F(t){let{onBlur:n}=e;n&&n(t)}function I(t){let{onDeleteOption:n}=e;n&&n(t)}function L(t){let{onClear:n}=e;n&&n(t)}function R(t){let{onPatternInput:n}=e;n&&n(t)}function z(e){(!e.relatedTarget||!l.value?.contains(e.relatedTarget))&&N(e)}function ee(e){l.value?.contains(e.relatedTarget)||F(e)}function V(e){L(e)}function H(){C.value=!0}function U(){C.value=!1}function W(t){e.active&&e.filterable&&t.target!==c.value&&t.preventDefault()}function G(e){I(e)}let K=a(!1);function q(t){if(t.key===`Backspace`&&!K.value&&!e.pattern.length){let{selectedOptions:t}=e;t?.length&&G(t[t.length-1])}}let J=null;function re(t){let{value:n}=s;n&&(n.textContent=t.target.value,A()),e.ignoreComposition&&K.value?J=t:R(t)}function ie(){K.value=!0}function ae(){K.value=!1,e.ignoreComposition&&R(J),J=null}function oe(t){S.value=!0,e.onPatternFocus?.(t)}function se(t){S.value=!1,e.onPatternBlur?.(t)}function Y(){if(e.filterable)S.value=!1,p.value?.blur(),c.value?.blur();else if(e.multiple){let{value:e}=d;e?.blur()}else{let{value:e}=f;e?.blur()}}function X(){e.filterable?(S.value=!1,p.value?.focus()):e.multiple?d.value?.focus():f.value?.focus()}function ce(){let{value:e}=c;e&&(M(),e.focus())}function le(){let{value:e}=c;e&&e.blur()}function Z(e){let{value:t}=m;t&&t.setTextContent(`+${e}`)}function ue(){let{value:e}=g;return e}function de(){return c.value}let fe=null;function pe(){fe!==null&&window.clearTimeout(fe)}function me(){e.active||(pe(),fe=window.setTimeout(()=>{k.value&&(x.value=!0)},100))}function he(){pe()}function ge(e){e||(pe(),x.value=!1)}b(k,e=>{e||(x.value=!1)}),h(()=>{u(()=>{let t=p.value;t&&(e.disabled?t.removeAttribute(`tabindex`):t.tabIndex=S.value?-1:0)})}),$e(l,e.onResize);let{inlineThemeDisabled:_e}=e,ve=n(()=>{let{size:t}=e,{common:{cubicBezierEaseInOut:n},self:{fontWeight:r,borderRadius:i,color:a,placeholderColor:o,textColor:s,paddingSingle:c,paddingMultiple:l,caretColor:u,colorDisabled:d,textColorDisabled:f,placeholderColorDisabled:p,colorActive:m,boxShadowFocus:h,boxShadowActive:g,boxShadowHover:_,border:v,borderFocus:y,borderHover:b,borderActive:x,arrowColor:S,arrowColorDisabled:C,loadingColor:T,colorActiveWarning:E,boxShadowFocusWarning:D,boxShadowActiveWarning:O,boxShadowHoverWarning:k,borderWarning:A,borderFocusWarning:j,borderHoverWarning:M,borderActiveWarning:N,colorActiveError:P,boxShadowFocusError:F,boxShadowActiveError:I,boxShadowHoverError:L,borderError:R,borderFocusError:z,borderHoverError:ee,borderActiveError:te,clearColor:V,clearColorHover:H,clearColorPressed:U,clearSize:W,arrowSize:G,[B(`height`,t)]:K,[B(`fontSize`,t)]:ne}}=w.value,q=Q(c),J=Q(l);return{"--n-bezier":n,"--n-border":v,"--n-border-active":x,"--n-border-focus":y,"--n-border-hover":b,"--n-border-radius":i,"--n-box-shadow-active":g,"--n-box-shadow-focus":h,"--n-box-shadow-hover":_,"--n-caret-color":u,"--n-color":a,"--n-color-active":m,"--n-color-disabled":d,"--n-font-size":ne,"--n-height":K,"--n-padding-single-top":q.top,"--n-padding-multiple-top":J.top,"--n-padding-single-right":q.right,"--n-padding-multiple-right":J.right,"--n-padding-single-left":q.left,"--n-padding-multiple-left":J.left,"--n-padding-single-bottom":q.bottom,"--n-padding-multiple-bottom":J.bottom,"--n-placeholder-color":o,"--n-placeholder-color-disabled":p,"--n-text-color":s,"--n-text-color-disabled":f,"--n-arrow-color":S,"--n-arrow-color-disabled":C,"--n-loading-color":T,"--n-color-active-warning":E,"--n-box-shadow-focus-warning":D,"--n-box-shadow-active-warning":O,"--n-box-shadow-hover-warning":k,"--n-border-warning":A,"--n-border-focus-warning":j,"--n-border-hover-warning":M,"--n-border-active-warning":N,"--n-color-active-error":P,"--n-box-shadow-focus-error":F,"--n-box-shadow-active-error":I,"--n-box-shadow-hover-error":L,"--n-border-error":R,"--n-border-focus-error":z,"--n-border-hover-error":ee,"--n-border-active-error":te,"--n-clear-size":W,"--n-clear-color":V,"--n-clear-color-hover":H,"--n-clear-color-pressed":U,"--n-arrow-size":G,"--n-font-weight":r}}),ye=_e?P(`internal-selection`,n(()=>e.size[0]),ve,e):void 0;return{mergedTheme:w,mergedClearable:T,mergedClsPrefix:t,rtlEnabled:o,patternInputFocused:S,filterablePlaceholder:E,label:O,selected:k,showTagsPanel:x,isComposing:K,counterRef:m,counterWrapperRef:g,patternInputMirrorRef:s,patternInputRef:c,selfRef:l,multipleElRef:d,singleElRef:f,patternInputWrapperRef:p,overflowRef:_,inputTagElRef:y,handleMouseDown:W,handleFocusin:z,handleClear:V,handleMouseEnter:H,handleMouseLeave:U,handleDeleteOption:G,handlePatternKeyDown:q,handlePatternInputInput:re,handlePatternInputBlur:se,handlePatternInputFocus:oe,handleMouseEnterCounter:me,handleMouseLeaveCounter:he,handleFocusout:ee,handleCompositionEnd:ae,handleCompositionStart:ie,onPopoverUpdateShow:ge,focus:X,focusInput:ce,blur:Y,blurInput:le,updateCounter:Z,getCounter:ue,getTail:de,renderLabel:e.renderLabel,cssVars:_e?void 0:ve,themeClass:ye?.themeClass,onRender:ye?.onRender}},render(){let{status:e,multiple:t,size:n,disabled:r,filterable:a,maxTagCount:o,bordered:l,clsPrefix:u,ellipsisTagPopoverProps:f,onRender:p,renderTag:h,renderLabel:g}=this;p?.();let v=o===`responsive`,y=typeof o==`number`,b=v||y,S=(m(),x(X,null,{default:()=>(m(),x(re,{clsPrefix:u,loading:this.loading,showArrow:this.showArrow,showClear:this.mergedClearable&&this.selected,onClear:this.handleClear},{default:()=>this.$slots.arrow?.()},1032,[`clsPrefix`,`loading`,`showArrow`,`showClear`,`onClear`]))},1024)),C;if(t){let{labelField:e}=this,t=t=>(m(),c(`div`,{class:L(`${u}-base-selection-tag-wrapper`),key:t.value},[h?(m(),c(i,{key:0},[H(()=>h({option:t,handleClose:()=>{this.handleDeleteOption(t)}}))],64)):(m(),x(Xe,{key:1,size:n,closable:!t.disabled,disabled:r,onClose:()=>{this.handleDeleteOption(t)},internalCloseIsButtonTag:!1,internalCloseFocusable:!1},{default:()=>g?g(t,!0):Oe(t[e],t,!0)},1032,[`size`,`closable`,`disabled`,`onClose`]))],2)),l=()=>(y?this.selectedOptions.slice(0,o):this.selectedOptions).map(t),p=a?(m(),c(`div`,{class:L(`${u}-base-selection-input-tag`),ref:`inputTagElRef`,key:`__input-tag__`},[s(`input`,d(this.inputProps,{ref:`patternInputRef`,tabindex:-1,disabled:r,value:this.pattern,autofocus:this.autofocus,class:`${u}-base-selection-input-tag__input`,onBlur:this.handlePatternInputBlur,onFocus:this.handlePatternInputFocus,onKeydown:this.handlePatternKeyDown,onInput:this.handlePatternInputInput,onCompositionstart:this.handleCompositionStart,onCompositionend:this.handleCompositionEnd}),null,16,vt),s(`span`,{ref:`patternInputMirrorRef`,class:L(`${u}-base-selection-input-tag__mirror`)},[H(()=>this.pattern)],2)],2)):null,_=v?()=>(m(),c(`div`,{class:L(`${u}-base-selection-tag-wrapper`),ref:`counterWrapperRef`},[(m(),x(Xe,{size:n,ref:`counterRef`,onMouseenter:this.handleMouseEnterCounter,onMouseleave:this.handleMouseLeaveCounter,disabled:r},null,8,[`size`,`onMouseenter`,`onMouseleave`,`disabled`]))],2)):void 0,w;if(y){let e=this.selectedOptions.length-o;e>0&&(w=(t=>(m(),c(`div`,{class:L(`${u}-base-selection-tag-wrapper`),key:`__counter__`},[(m(),x(Xe,{size:n,ref:`counterRef`,onMouseenter:this.handleMouseEnterCounter,disabled:r},{default:()=>`+${e}`},1032,[`size`,`onMouseenter`,`disabled`]))],2)))(w))}let T=v?a?(m(),x(Ve,{key:3,ref:`overflowRef`,updateCounter:this.updateCounter,getCounter:this.getCounter,getTail:this.getTail,style:{width:`100%`,display:`flex`,overflow:`hidden`}},{default:l,counter:_,tail:()=>p},1032,[`updateCounter`,`getCounter`,`getTail`])):(m(),x(Ve,{key:4,ref:`overflowRef`,updateCounter:this.updateCounter,getCounter:this.getCounter,style:{width:`100%`,display:`flex`,overflow:`hidden`}},{default:l,counter:_},1032,[`updateCounter`,`getCounter`])):y&&w?l().concat(w):l(),E=b?()=>(m(),c(`div`,{class:L(`${u}-base-selection-popover`)},[v?(m(),c(i,{key:0},[H(()=>l())],64)):(m(),c(i,{key:1},[H(()=>this.selectedOptions.map(t))],64))],2)):void 0,D=b?{show:this.showTagsPanel,trigger:`hover`,overlap:!0,placement:`top`,width:`trigger`,onUpdateShow:this.onPopoverUpdateShow,theme:this.mergedTheme.peers.Popover,themeOverrides:this.mergedTheme.peerOverrides.Popover,...f}:null,O=!this.selected&&(!this.active||!this.pattern&&!this.isComposing)?(m(),c(`div`,{key:5,class:L(`${u}-base-selection-placeholder ${u}-base-selection-overlay`)},[s(`div`,{class:L(`${u}-base-selection-placeholder__inner`)},[H(()=>this.placeholder)],2)],2)):null,k=a?(m(),c(`div`,{key:6,ref:`patternInputWrapperRef`,class:L(`${u}-base-selection-tags`)},[H(()=>T),v?H(()=>null):(m(),c(i,{key:1},[H(()=>p)],64)),H(()=>S)],2)):(m(),c(`div`,{key:7,ref:`multipleElRef`,class:L(`${u}-base-selection-tags`),tabindex:r?void 0:0},[H(()=>T),H(()=>S)],10,yt));C=(e=>(m(),c(i,{key:8},[b?(m(),x(fe,d({key:0},D,{scrollable:!0,style:`max-height: calc(var(--v-target-height) * 6.6);`}),{trigger:()=>k,default:E},1040)):(m(),c(i,{key:1},[H(()=>k)],64)),H(()=>O)],64)))(C)}else if(a){let e=this.pattern||this.isComposing,t=this.active?!e:!this.selected,n=!this.active&&this.selected;C=(e=>(m(),c(`div`,{key:9,ref:`patternInputWrapperRef`,class:L(`${u}-base-selection-label`),title:this.patternInputFocused?void 0:Qe(this.label)},[s(`input`,d(this.inputProps,{ref:`patternInputRef`,class:`${u}-base-selection-input`,value:this.active?this.pattern:``,placeholder:``,readonly:r,disabled:r,tabindex:-1,autofocus:this.autofocus,onFocus:this.handlePatternInputFocus,onBlur:this.handlePatternInputBlur,onInput:this.handlePatternInputInput,onCompositionstart:this.handleCompositionStart,onCompositionend:this.handleCompositionEnd}),null,16,xt),n?(m(),c(`div`,{class:L(`${u}-base-selection-label__render-label ${u}-base-selection-overlay`),key:`input`},[s(`div`,{class:L(`${u}-base-selection-overlay__wrapper`)},[h?(m(),c(i,{key:0},[H(()=>h({option:this.selectedOption,handleClose:()=>{}}))],64)):(m(),c(i,{key:1},[g?(m(),c(i,{key:0},[H(()=>g(this.selectedOption,!0))],64)):(m(),c(i,{key:1},[H(()=>Oe(this.label,this.selectedOption,!0))],64))],64))],2)],2)):H(()=>null),t?(m(),c(`div`,{class:L(`${u}-base-selection-placeholder ${u}-base-selection-overlay`),key:`placeholder`},[s(`div`,{class:L(`${u}-base-selection-overlay__wrapper`)},[H(()=>this.filterablePlaceholder)],2)],2)):H(()=>null),H(()=>S)],10,bt)))(C)}else C=(e=>(m(),c(`div`,{key:10,ref:`singleElRef`,class:L(`${u}-base-selection-label`),tabindex:this.disabled?void 0:0},[this.label===void 0?(m(),c(`div`,{class:L(`${u}-base-selection-placeholder ${u}-base-selection-overlay`),key:`placeholder`},[s(`div`,{class:L(`${u}-base-selection-placeholder__inner`)},[H(()=>this.placeholder)],2)],2)):(m(),c(`div`,{class:L(`${u}-base-selection-input`),title:Qe(this.label),key:`input`},[s(`div`,{class:L(`${u}-base-selection-input__content`)},[h?(m(),c(i,{key:0},[H(()=>h({option:this.selectedOption,handleClose:()=>{}}))],64)):(m(),c(i,{key:1},[g?(m(),c(i,{key:0},[H(()=>g(this.selectedOption,!0))],64)):(m(),c(i,{key:1},[H(()=>Oe(this.label,this.selectedOption,!0))],64))],64))],2)],10,[`title`])),H(()=>S)],10,St)))(C);return m(),c(`div`,{ref:`selfRef`,class:L([`${u}-base-selection`,this.rtlEnabled&&`${u}-base-selection--rtl`,this.themeClass,e&&`${u}-base-selection--${e}-status`,{[`${u}-base-selection--active`]:this.active,[`${u}-base-selection--selected`]:this.selected||this.active&&this.pattern,[`${u}-base-selection--disabled`]:this.disabled,[`${u}-base-selection--multiple`]:this.multiple,[`${u}-base-selection--focus`]:this.focused}]),style:_(this.cssVars),onClick:this.onClick,onMouseenter:this.handleMouseEnter,onMouseleave:this.handleMouseLeave,onKeydown:this.onKeydown,onFocusin:this.handleFocusin,onFocusout:this.handleFocusout,onMousedown:this.handleMouseDown},[H(()=>C),l?(m(),c(`div`,{key:0,class:L(`${u}-base-selection__border`)},null,2)):H(()=>null),l?(m(),c(`div`,{key:2,class:L(`${u}-base-selection__state-border`)},null,2)):H(()=>null)],46,Ct)}});function Tt(e){let{boxShadow2:t}=e;return{menuBoxShadow:t}}var Et=F({name:`Select`,common:I,peers:{InternalSelection:gt,InternalSelectMenu:ze},self:Tt}),Dt=j([S(`select`,`
 z-index: auto;
 outline: none;
 width: 100%;
 position: relative;
 font-weight: var(--n-font-weight);
 `),S(`select-menu`,`
 margin: 4px 0;
 box-shadow: var(--n-menu-box-shadow);
 `,[Z({originalTransition:`background-color .3s var(--n-bezier), box-shadow .3s var(--n-bezier)`})])]),Ot={...D.props,to:me.propTo,bordered:{type:Boolean,default:void 0},clearable:Boolean,clearCreatedOptionsOnClear:{type:Boolean,default:!0},clearFilterAfterSelect:{type:Boolean,default:!0},options:{type:Array,default:()=>[]},defaultValue:{type:[String,Number,Array],default:null},keyboard:{type:Boolean,default:!0},value:[String,Number,Array],placeholder:String,menuProps:Object,multiple:Boolean,size:String,menuSize:{type:String},filterable:Boolean,disabled:{type:Boolean,default:void 0},remote:Boolean,loading:Boolean,filter:Function,placement:{type:String,default:`bottom-start`},widthMode:{type:String,default:`trigger`},tag:Boolean,onCreate:Function,fallbackOption:{type:[Function,Boolean],default:void 0},show:{type:Boolean,default:void 0},showArrow:{type:Boolean,default:!0},maxTagCount:[Number,String],ellipsisTagPopoverProps:Object,consistentMenuWidth:{type:Boolean,default:!0},virtualScroll:{type:Boolean,default:!0},labelField:{type:String,default:`label`},valueField:{type:String,default:`value`},childrenField:{type:String,default:`children`},renderLabel:Function,renderOption:Function,renderTag:Function,"onUpdate:value":[Function,Array],inputProps:Object,nodeProps:Function,ignoreComposition:{type:Boolean,default:!0},showOnFocus:Boolean,onUpdateValue:[Function,Array],onBlur:[Function,Array],onClear:[Function,Array],onFocus:[Function,Array],onScroll:[Function,Array],onSearch:[Function,Array],onUpdateShow:[Function,Array],"onUpdate:show":[Function,Array],displayDirective:{type:String,default:`show`},resetMenuOnOptionsChange:{type:Boolean,default:!0},status:String,showCheckmark:{type:Boolean,default:!0},scrollbarProps:Object,onChange:[Function,Array],items:Array},kt=g({name:`Select`,props:Ot,slots:Object,setup(e){let{mergedClsPrefixRef:t,mergedBorderedRef:i,namespaceRef:o,inlineThemeDisabled:s,mergedComponentPropsRef:c}=ne(e),l=D(`Select`,`-select`,Dt,Et,e,t),u=a(e.defaultValue),d=r(e,`value`),f=we(d,u),p=a(!1),m=a(``),h=Te(e,[`items`,`options`]),g=a([]),_=a([]),v=n(()=>_.value.concat(g.value).concat(h.value)),y=n(()=>{let{filter:t}=e;if(t)return t;let{labelField:n,valueField:r}=e;return(e,t)=>{if(!t)return!1;let i=t[n];if(typeof i==`string`)return dt(e,i);let a=t[r];return typeof a==`string`?dt(e,a):typeof a==`number`&&dt(e,String(a))}}),x=n(()=>{if(e.remote)return h.value;{let{value:t}=v,{value:n}=m;return!n.length||!e.filterable?t:pt(t,y.value,n,e.childrenField)}}),S=n(()=>{let{valueField:t,childrenField:n}=e,r=ft(t,n);return pe(x.value,r)}),C=n(()=>mt(v.value,e.valueField,e.childrenField)),w=a(!1),T=we(r(e,`show`),w),E=a(null),O=a(null),A=a(null),{localeRef:j}=J(`Select`),N=n(()=>e.placeholder??j.value.placeholder),F=[],I=a(new Map),L=n(()=>{let{fallbackOption:t}=e;if(t===void 0){let{labelField:t,valueField:n}=e;return e=>({[t]:String(e),[n]:e})}return t===!1?!1:e=>Object.assign(t(e),{value:e})});function R(t){let n=e.remote,{value:r}=I,{value:i}=C,{value:a}=L,o=[];return t.forEach(e=>{if(i.has(e))o.push(i.get(e));else if(n&&r.has(e))o.push(r.get(e));else if(a){let t=a(e);t&&o.push(t)}}),o}let z=n(()=>{if(e.multiple){let{value:e}=f;return Array.isArray(e)?R(e):[]}return null}),ee=n(()=>{let{value:t}=f;return!e.multiple&&!Array.isArray(t)?t===null?null:R([t])[0]||null:null}),B=k(e,{mergedSize:t=>{let{size:n}=e;if(n)return n;let{mergedSize:r}=t||{};return r?.value?r.value:c?.value?.Select?.size||`medium`}}),{mergedSizeRef:te,mergedDisabledRef:V,mergedStatusRef:H}=B;function U(t,n){let{onChange:r,"onUpdate:value":i,onUpdateValue:a}=e,{nTriggerFormChange:o,nTriggerFormInput:s}=B;r&&M(r,t,n),a&&M(a,t,n),i&&M(i,t,n),u.value=t,o(),s()}function W(t){let{onBlur:n}=e,{nTriggerFormBlur:r}=B;n&&M(n,t),r()}function G(){let{onClear:t}=e;t&&M(t)}function K(t){let{onFocus:n,showOnFocus:r}=e,{nTriggerFormFocus:i}=B;n&&M(n,t),i(),r&&Y()}function re(t){let{onSearch:n}=e;n&&M(n,t)}function ae(t){let{onScroll:n}=e;n&&M(n,t)}function oe(){let{remote:t,multiple:n}=e;if(t){let{value:t}=I;if(n){let{valueField:n}=e;z.value?.forEach(e=>{t.set(e[n],e)})}else{let n=ee.value;n&&t.set(n[e.valueField],n)}}}function se(t){let{onUpdateShow:n,"onUpdate:show":r}=e;n&&M(n,t),r&&M(r,t),w.value=t}function Y(){V.value||(se(!0),w.value=!0,e.filterable&&Ne())}function X(){se(!1)}function ce(){m.value=``,_.value=F}let Z=a(!1);function ue(){e.filterable&&(Z.value=!0)}function de(){e.filterable&&(Z.value=!1,T.value||ce())}function fe(){V.value||(T.value?e.filterable?Ne():X():Y())}function ge(e){A.value?.selfRef?.contains(e.relatedTarget)||(p.value=!1,W(e),X())}function _e(e){K(e),p.value=!0}function ve(){p.value=!0}function ye(e){E.value?.$el.contains(e.relatedTarget)||(p.value=!1,W(e),X())}function be(){E.value?.focus(),X()}function Q(e){T.value&&(E.value?.$el.contains(ie(e))||X())}function xe(t){if(!Array.isArray(t))return[];if(L.value)return Array.from(t);{let{remote:n}=e,{value:r}=C;if(n){let{value:e}=I;return t.filter(t=>r.has(t)||e.has(t))}return t.filter(e=>r.has(e))}}function Se(e){Ce(e.rawNode)}function Ce(t){if(V.value)return;let{tag:n,remote:r,clearFilterAfterSelect:i,valueField:a}=e;if(n&&!r){let{value:e}=_,t=e[0]||null;if(t){let e=g.value;e.length?e.push(t):g.value=[t],_.value=F}}if(r&&I.value.set(t[a],t),e.multiple){let e=xe(f.value),o=e.findIndex(e=>e===t[a]);if(~o){if(e.splice(o,1),n&&!r){let e=Ee(t[a]);~e&&(g.value.splice(e,1),i&&(m.value=``))}}else e.push(t[a]),i&&(m.value=``);U(e,R(e))}else{if(n&&!r){let e=Ee(t[a]);~e?g.value=[g.value[e]]:g.value=F}Me(),X(),U(t[a],t)}}function Ee(t){return g.value.findIndex(n=>n[e.valueField]===t)}function De(t){T.value||Y();let{value:n}=t.target;m.value=n;let{tag:r,remote:i}=e;if(re(n),r&&!i){if(!n){_.value=F;return}let{onCreate:t}=e,r=t?t(n):{[e.labelField]:n,[e.valueField]:n},{valueField:i,labelField:a}=e;h.value.some(e=>e[i]===r[i]||e[a]===r[a])||g.value.some(e=>e[i]===r[i]||e[a]===r[a])?_.value=F:_.value=[r]}}function Oe(t){t.stopPropagation();let{multiple:n,tag:r,remote:i,clearCreatedOptionsOnClear:a}=e;!n&&e.filterable&&X(),r&&!i&&a&&(g.value=F),G(),n?U([],[]):U(null,null)}function ke(e){!he(e,`action`)&&!he(e,`empty`)&&!he(e,`header`)&&e.preventDefault()}function Ae(e){ae(e)}function je(t){if(!e.keyboard){t.preventDefault();return}switch(t.key){case` `:if(e.filterable)break;t.preventDefault();case`Enter`:if(!E.value?.isComposing){if(T.value){let t=A.value?.getPendingTmNode();t?Se(t):e.filterable||(X(),Me())}else if(Y(),e.tag&&Z.value){let t=_.value[0];if(t){let n=t[e.valueField],{value:r}=f;e.multiple&&Array.isArray(r)&&r.includes(n)||Ce(t)}}}t.preventDefault();break;case`ArrowUp`:if(t.preventDefault(),e.loading)return;T.value&&A.value?.prev();break;case`ArrowDown`:if(t.preventDefault(),e.loading)return;T.value?A.value?.next():Y();break;case`Escape`:T.value&&(le(t),X()),E.value?.focus()}}function Me(){E.value?.focus()}function Ne(){E.value?.focusInput()}function Pe(){T.value&&O.value?.syncPosition()}oe(),b(r(e,`options`),oe);let Fe={focus:()=>{E.value?.focus()},focusInput:()=>{E.value?.focusInput()},blur:()=>{E.value?.blur()},blurInput:()=>{E.value?.blurInput()}},Ie=n(()=>{let{self:{menuBoxShadow:e}}=l.value;return{"--n-menu-box-shadow":e}}),Le=s?P(`select`,void 0,Ie,e):void 0;return{...Fe,mergedStatus:H,mergedClsPrefix:t,mergedBordered:i,namespace:o,treeMate:S,isMounted:q(),triggerRef:E,menuRef:A,pattern:m,uncontrolledShow:w,mergedShow:T,adjustedTo:me(e),uncontrolledValue:u,mergedValue:f,followerRef:O,localizedPlaceholder:N,selectedOption:ee,selectedOptions:z,mergedSize:te,mergedDisabled:V,focused:p,activeWithoutMenuOpen:Z,inlineThemeDisabled:s,onTriggerInputFocus:ue,onTriggerInputBlur:de,handleTriggerOrMenuResize:Pe,handleMenuFocus:ve,handleMenuBlur:ye,handleMenuTabOut:be,handleTriggerClick:fe,handleToggle:Se,handleDeleteOption:Ce,handlePatternInput:De,handleClear:Oe,handleTriggerBlur:ge,handleTriggerFocus:_e,handleKeydown:je,handleMenuAfterLeave:ce,handleMenuClickOutside:Q,handleMenuScroll:Ae,handleMenuKeydown:je,handleMenuMousedown:ke,mergedTheme:l,cssVars:s?void 0:Ie,themeClass:Le?.themeClass,onRender:Le?.onRender}},render(){return m(),c(`div`,{class:L(`${this.mergedClsPrefix}-select`)},[t(ve,null,{_:1,default:z(()=>[(m(),x(ge,null,{_:1,default:z(()=>(m(),x(wt,{ref:`triggerRef`,inlineThemeDisabled:this.inlineThemeDisabled,status:this.mergedStatus,inputProps:this.inputProps,clsPrefix:this.mergedClsPrefix,showArrow:this.showArrow,maxTagCount:this.maxTagCount,ellipsisTagPopoverProps:this.ellipsisTagPopoverProps,bordered:this.mergedBordered,active:this.activeWithoutMenuOpen||this.mergedShow,pattern:this.pattern,placeholder:this.localizedPlaceholder,selectedOption:this.selectedOption,selectedOptions:this.selectedOptions,multiple:this.multiple,renderTag:this.renderTag,renderLabel:this.renderLabel,filterable:this.filterable,clearable:this.clearable,disabled:this.mergedDisabled,size:this.mergedSize,theme:this.mergedTheme.peers.InternalSelection,labelField:this.labelField,valueField:this.valueField,themeOverrides:this.mergedTheme.peerOverrides.InternalSelection,loading:this.loading,focused:this.focused,onClick:this.handleTriggerClick,onDeleteOption:this.handleDeleteOption,onPatternInput:this.handlePatternInput,onClear:this.handleClear,onBlur:this.handleTriggerBlur,onFocus:this.handleTriggerFocus,onKeydown:this.handleKeydown,onPatternBlur:this.onTriggerInputBlur,onPatternFocus:this.onTriggerInputFocus,onResize:this.handleTriggerOrMenuResize,ignoreComposition:this.ignoreComposition},{_:1,arrow:z(()=>[this.$slots.arrow?.()])},8,`inlineThemeDisabled.status.inputProps.clsPrefix.showArrow.maxTagCount.ellipsisTagPopoverProps.bordered.active.pattern.placeholder.selectedOption.selectedOptions.multiple.renderTag.renderLabel.filterable.clearable.disabled.size.theme.labelField.valueField.themeOverrides.loading.focused.onClick.onDeleteOption.onPatternInput.onClear.onBlur.onFocus.onKeydown.onPatternBlur.onPatternFocus.onResize.ignoreComposition`.split(`.`))))})),(m(),x(be,{ref:`followerRef`,show:this.mergedShow,to:this.adjustedTo,teleportDisabled:this.adjustedTo===me.tdkey,containerClass:this.namespace,width:this.consistentMenuWidth?`target`:void 0,minWidth:`target`,placement:this.placement},{_:1,default:z(()=>(m(),x(V,{name:`fade-in-scale-up-transition`,appear:this.isMounted,onAfterLeave:this.handleMenuAfterLeave},{_:1,default:z(()=>this.mergedShow||this.displayDirective===`show`?(this.onRender?.(),e((m(),x(ct,d(this.menuProps,{ref:`menuRef`,onResize:this.handleTriggerOrMenuResize,inlineThemeDisabled:this.inlineThemeDisabled,virtualScroll:this.consistentMenuWidth&&this.virtualScroll,class:[`${this.mergedClsPrefix}-select-menu`,this.themeClass,this.menuProps?.class],clsPrefix:this.mergedClsPrefix,focusable:!0,labelField:this.labelField,valueField:this.valueField,autoPending:!0,nodeProps:this.nodeProps,theme:this.mergedTheme.peers.InternalSelectMenu,themeOverrides:this.mergedTheme.peerOverrides.InternalSelectMenu,treeMate:this.treeMate,multiple:this.multiple,size:this.menuSize,renderOption:this.renderOption,renderLabel:this.renderLabel,value:this.mergedValue,style:[this.menuProps?.style,this.cssVars],onToggle:this.handleToggle,onScroll:this.handleMenuScroll,onFocus:this.handleMenuFocus,onBlur:this.handleMenuBlur,onKeydown:this.handleMenuKeydown,onTabOut:this.handleMenuTabOut,onMousedown:this.handleMenuMousedown,show:this.mergedShow,showCheckmark:this.showCheckmark,resetMenuOnOptionsChange:this.resetMenuOnOptionsChange,scrollbarProps:this.scrollbarProps}),{_:1,empty:z(()=>[this.$slots.empty?.()]),header:z(()=>[this.$slots.header?.()]),action:z(()=>[this.$slots.action?.()])},16,`onResize.inlineThemeDisabled.virtualScroll.class.clsPrefix.labelField.valueField.nodeProps.theme.themeOverrides.treeMate.multiple.size.renderOption.renderLabel.value.style.onToggle.onScroll.onFocus.onBlur.onKeydown.onTabOut.onMousedown.show.showCheckmark.resetMenuOnOptionsChange.scrollbarProps`.split(`.`))),this.displayDirective===`show`?[[R,this.mergedShow],[Y,this.handleMenuClickOutside,void 0,{capture:!0}]]:[[Y,this.handleMenuClickOutside,void 0,{capture:!0}]])):null)},8,[`appear`,`onAfterLeave`])))},8,[`show`,`to`,`teleportDisabled`,`containerClass`,`width`,`placement`]))])})],2)}});export{tt as a,Ie as c,ct as i,Me as l,Et as n,Qe as o,ft as r,ze as s,kt as t};
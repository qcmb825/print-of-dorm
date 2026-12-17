import{Ct as e,I as t,L as n,Lt as r,M as i,Mt as a,Q as o,R as s,V as c,X as l,bt as u,et as d,lt as f,ot as p,q as m,tn as h,tt as g,ut as _,yt as v,z as y}from"./client-BEiZIFW6.js";import{$t as b,Gt as x,H as S,I as C,Qt as w,R as T,St as E,U as D,V as O,W as k,Xt as A,dt as j,fn as M,g as N,gt as P,in as F,j as I,mt as L,nn as R,pt as ee,rn as te,tn as z,un as B,ut as ne,v as V,wt as H,yt as re}from"./motion-BBb5TEae.js";import{N as U,O as W,g as ie,s as G}from"./event-C7kjqQ5b.js";import{i as K}from"./misc-ILuaUA1n.js";import{n as ae,r as oe,t as se}from"./cssr-COwMf0bv.js";import{t as ce}from"./use-merged-state-Bsrs1iY3.js";import{t as le}from"./use-compitable-BlExxemR.js";import{t as ue}from"./ChevronRight-BRlzuOim.js";import{t as de}from"./Add-BrdFT1Q4.js";import{d as fe,p as pe,y as me}from"./index-DnT-O5Cs.js";var he=/\s/;function ge(e){for(var t=e.length;t--&&he.test(e.charAt(t)););return t}var q=/^\s+/;function J(e){return e&&e.slice(0,ge(e)+1).replace(q,``)}var Y=NaN,_e=/^[-+]0x[0-9a-f]+$/i,ve=/^0b[01]+$/i,ye=/^0o[0-7]+$/i,be=parseInt;function X(e){if(typeof e==`number`)return e;if(U(e))return Y;if(x(e)){var t=typeof e.valueOf==`function`?e.valueOf():e;e=x(t)?t+``:t}if(typeof e!=`string`)return e===0?e:+e;e=J(e);var n=ve.test(e);return n||ye.test(e)?be(e.slice(2),n?2:8):_e.test(e)?Y:+e}var Z=function(){return A.Date.now()},xe=`Expected a function`,Se=Math.max,Q=Math.min;function Ce(e,t,n){var r,i,a,o,s,c,l=0,u=!1,d=!1,f=!0;if(typeof e!=`function`)throw TypeError(xe);t=X(t)||0,x(n)&&(u=!!n.leading,d=`maxWait`in n,a=d?Se(X(n.maxWait)||0,t):a,f=`trailing`in n?!!n.trailing:f);function p(t){var n=r,a=i;return r=i=void 0,l=t,o=e.apply(a,n),o}function m(e){return l=e,s=setTimeout(_,t),u?p(e):o}function h(e){var n=e-c,r=e-l,i=t-n;return d?Q(i,a-r):i}function g(e){var n=e-c,r=e-l;return c===void 0||n>=t||n<0||d&&r>=a}function _(){var e=Z();if(g(e))return v(e);s=setTimeout(_,h(e))}function v(e){return s=void 0,f&&r?p(e):(r=i=void 0,o)}function y(){s!==void 0&&clearTimeout(s),l=0,r=c=i=s=void 0}function b(){return s===void 0?o:v(Z())}function S(){var e=Z(),n=g(e);if(r=arguments,i=this,c=e,n){if(s===void 0)return m(c);if(d)return clearTimeout(s),s=setTimeout(_,t),p(c)}return s===void 0&&(s=setTimeout(_,t)),o}return S.cancel=y,S.flush=b,S}var $=`Expected a function`;function we(e,t,n){var r=!0,i=!0;if(typeof e!=`function`)throw TypeError($);return x(n)&&(r=`leading`in n?!!n.leading:r,i=`trailing`in n?!!n.trailing:i),Ce(e,t,{leading:r,maxWait:t,trailing:i})}var Te=se(`.v-x-scroll`,{overflow:`auto`,scrollbarWidth:`none`},[se(`&::-webkit-scrollbar`,{width:0,height:0})]),Ee=m({name:`XScroll`,props:{disabled:Boolean,onScroll:Function},setup(){let e=a(null);function t(e){e.currentTarget.offsetWidth<e.currentTarget.scrollWidth&&e.deltaY!==0&&(e.currentTarget.scrollLeft+=e.deltaY+e.deltaX,e.preventDefault())}let n=P();return Te.mount({id:`vueuc/x-scroll`,head:!0,anchorMetaName:ae,ssr:n}),Object.assign({selfRef:e,handleWheel:t},{scrollTo(...t){var n;(n=e.value)==null||n.scrollTo(...t)}})},render(){return l(`div`,{ref:`selfRef`,onScroll:this.onScroll,onWheel:this.disabled?void 0:this.handleWheel,class:`v-x-scroll`},this.$slots)}}),De=m({name:`ChevronLeft`,render(){return(()=>{let e=ne(`dfe229c2639b2082`);return e[0]||=s(`svg`,{viewBox:`0 0 16 16`,fill:`none`,xmlns:`http://www.w3.org/2000/svg`},[s(`path`,{d:`M10.3536 3.14645C10.5488 3.34171 10.5488 3.65829 10.3536 3.85355L6.20711 8L10.3536 12.1464C10.5488 12.3417 10.5488 12.6583 10.3536 12.8536C10.1583 13.0488 9.84171 13.0488 9.64645 12.8536L5.14645 8.35355C4.95118 8.15829 4.95118 7.84171 5.14645 7.64645L9.64645 3.14645C9.84171 2.95118 10.1583 2.95118 10.3536 3.14645Z`,fill:`currentColor`})],-1)})()}}),Oe={tabFontSizeSmall:`14px`,tabFontSizeMedium:`14px`,tabFontSizeLarge:`16px`,tabGapSmallLine:`36px`,tabGapMediumLine:`36px`,tabGapLargeLine:`36px`,tabGapSmallLineVertical:`8px`,tabGapMediumLineVertical:`8px`,tabGapLargeLineVertical:`8px`,tabPaddingSmallLine:`6px 0`,tabPaddingMediumLine:`10px 0`,tabPaddingLargeLine:`14px 0`,tabPaddingVerticalSmallLine:`6px 12px`,tabPaddingVerticalMediumLine:`8px 16px`,tabPaddingVerticalLargeLine:`10px 20px`,tabGapSmallBar:`36px`,tabGapMediumBar:`36px`,tabGapLargeBar:`36px`,tabGapSmallBarVertical:`8px`,tabGapMediumBarVertical:`8px`,tabGapLargeBarVertical:`8px`,tabPaddingSmallBar:`4px 0`,tabPaddingMediumBar:`6px 0`,tabPaddingLargeBar:`10px 0`,tabPaddingVerticalSmallBar:`6px 12px`,tabPaddingVerticalMediumBar:`8px 16px`,tabPaddingVerticalLargeBar:`10px 20px`,tabGapSmallCard:`4px`,tabGapMediumCard:`4px`,tabGapLargeCard:`4px`,tabGapSmallCardVertical:`4px`,tabGapMediumCardVertical:`4px`,tabGapLargeCardVertical:`4px`,tabPaddingSmallCard:`8px 16px`,tabPaddingMediumCard:`10px 20px`,tabPaddingLargeCard:`12px 24px`,tabPaddingSmallSegment:`4px 0`,tabPaddingMediumSegment:`6px 0`,tabPaddingLargeSegment:`8px 0`,tabPaddingVerticalLargeSegment:`0 8px`,tabPaddingVerticalSmallCard:`8px 12px`,tabPaddingVerticalMediumCard:`10px 16px`,tabPaddingVerticalLargeCard:`12px 20px`,tabPaddingVerticalSmallSegment:`0 4px`,tabPaddingVerticalMediumSegment:`0 6px`,tabGapSmallSegment:`0`,tabGapMediumSegment:`0`,tabGapLargeSegment:`0`,tabGapSmallSegmentVertical:`0`,tabGapMediumSegmentVertical:`0`,tabGapLargeSegmentVertical:`0`,panePaddingSmall:`8px 0 0 0`,panePaddingMedium:`12px 0 0 0`,panePaddingLarge:`16px 0 0 0`,closeSize:`18px`,closeIconSize:`14px`};function ke(e){let{textColor2:t,primaryColor:n,textColorDisabled:r,closeIconColor:i,closeIconColorHover:a,closeIconColorPressed:o,closeColorHover:s,closeColorPressed:c,tabColor:l,baseColor:u,dividerColor:d,fontWeight:f,textColor1:p,borderRadius:m,fontSize:h,fontWeightStrong:g}=e;return{...Oe,colorSegment:l,tabFontSizeCard:h,tabTextColorLine:p,tabTextColorActiveLine:n,tabTextColorHoverLine:n,tabTextColorDisabledLine:r,tabTextColorSegment:p,tabTextColorActiveSegment:t,tabTextColorHoverSegment:t,tabTextColorDisabledSegment:r,tabTextColorBar:p,tabTextColorActiveBar:n,tabTextColorHoverBar:n,tabTextColorDisabledBar:r,tabTextColorCard:p,tabTextColorHoverCard:p,tabTextColorActiveCard:n,tabTextColorDisabledCard:r,barColor:n,closeIconColor:i,closeIconColorHover:a,closeIconColorPressed:o,closeColorHover:s,closeColorPressed:c,closeBorderRadius:m,tabColor:l,tabColorSegment:u,tabBorderColor:d,tabFontWeightActive:f,tabFontWeight:f,tabBorderRadius:m,paneTextColor:t,fontWeightStrong:g}}var Ae=O({name:`Tabs`,common:k,peers:{Button:V},self:ke}),je=E(`n-tabs`),Me={tab:[String,Number,Object,Function],name:{type:[String,Number],required:!0},disabled:Boolean,displayDirective:{type:String,default:`if`},closable:{type:Boolean,default:void 0},tabProps:Object,label:[String,Number,Object,Function]},Ne=m({__TAB_PANE__:!0,name:`TabPane`,alias:[`TabPanel`],props:Me,slots:Object,setup(e){let t=o(je,null);return t||H(`tab-pane`,"`n-tab-pane` must be placed inside `n-tabs`."),{style:t.paneStyleRef,class:t.paneClassRef,mergedClsPrefix:t.mergedClsPrefixRef}},render(){return f(),c(`div`,{class:j([`${this.mergedClsPrefix}-tab-pane`,this.class]),style:h(this.style)},[L(()=>this.$slots.default?.())],6)}}),Pe=[`data-name`,`data-disabled`],Fe={internalLeftPadded:Boolean,internalAddable:Boolean,internalCreatedByPane:Boolean,...fe(Me,[`displayDirective`])},Ie=m({__TAB__:!0,inheritAttrs:!1,name:`Tab`,props:Fe,setup(e){let{mergedClsPrefixRef:t,valueRef:r,typeRef:i,closableRef:a,tabStyleRef:s,addTabStyleRef:c,tabClassRef:l,addTabClassRef:u,tabChangeIdRef:d,onBeforeLeaveRef:f,triggerRef:p,handleAdd:m,activateTab:h,handleClose:g}=o(je);return{trigger:p,mergedClosable:n(()=>{if(e.internalAddable)return!1;let{closable:t}=e;return t===void 0?a.value:t}),style:s,addStyle:c,tabClass:l,addTabClass:u,clsPrefix:t,value:r,type:i,handleClose(t){t.stopPropagation(),!e.disabled&&g(e.name)},activateTab(){if(e.disabled)return;if(e.internalAddable){m();return}let{name:t}=e,n=++d.id;if(t!==r.value){let{value:i}=f;i?Promise.resolve(i(e.name,r.value)).then(e=>{e&&d.id===n&&h(t)}):h(t)}}}},render(){let{internalAddable:e,clsPrefix:t,name:n,disabled:r,label:a,tab:o,value:l,mergedClosable:u,trigger:p,$slots:{default:m}}=this,h=a??o;return f(),c(`div`,{class:j(`${t}-tabs-tab-wrapper`)},[this.internalLeftPadded?(f(),c(`div`,{key:0,class:j(`${t}-tabs-tab-pad`)},null,2)):L(()=>null),(f(),c(`div`,d({key:n,"data-name":n,"data-disabled":r?!0:void 0},d({class:[`${t}-tabs-tab`,l===n&&`${t}-tabs-tab--active`,r&&`${t}-tabs-tab--disabled`,u&&`${t}-tabs-tab--closable`,e&&`${t}-tabs-tab--addable`,e?this.addTabClass:this.tabClass],onClick:p===`click`?this.activateTab:void 0,onMouseenter:p===`hover`?this.activateTab:void 0,style:e?this.addStyle:this.style},this.internalCreatedByPane?this.tabProps||{}:this.$attrs)),[s(`span`,{class:j(`${t}-tabs-tab__label`)},[e?(f(),c(i,{key:0},[s(`div`,{class:j(`${t}-tabs-tab__height-placeholder`)},`\xA0`,2),(f(),y(W,{clsPrefix:t},{default:()=>(f(),y(de))},1032,[`clsPrefix`]))],64)):(f(),c(i,{key:1},[m?(f(),c(i,{key:0},[L(()=>m())],64)):(f(),c(i,{key:1},[typeof h==`object`?(f(),c(i,{key:0},[L(()=>h)],64)):(f(),c(i,{key:1},[L(()=>pe(h??n))],64))],64))],64))],2),u&&this.type===`card`?(f(),y(me,{key:0,clsPrefix:t,class:j(`${t}-tabs-tab__close`),onClick:this.handleClose,disabled:r},null,8,[`clsPrefix`,`class`,`onClick`,`disabled`])):L(()=>null)],16,Pe))],2)}}),Le=b(`tabs`,`
 box-sizing: border-box;
 width: 100%;
 display: flex;
 flex-direction: column;
 transition:
 background-color .3s var(--n-bezier),
 border-color .3s var(--n-bezier);
`,[w(`&.transition-disabled`,[b(`tabs-tab`,`
 transition: none !important;
 `),b(`tabs-nav-scroll-content`,`
 transition: none !important;
 `),b(`tabs-tab-pad`,`
 transition: none !important;
 `)]),R(`segment-type`,[b(`tabs-rail`,[w(`&.transition-disabled`,[b(`tabs-capsule`,`
 transition: none;
 `)])])]),R(`top`,[b(`tab-pane`,`
 padding: var(--n-pane-padding-top) var(--n-pane-padding-right) var(--n-pane-padding-bottom) var(--n-pane-padding-left);
 `)]),R(`left`,[b(`tab-pane`,`
 padding: var(--n-pane-padding-right) var(--n-pane-padding-bottom) var(--n-pane-padding-left) var(--n-pane-padding-top);
 `)]),R(`left, right`,`
 flex-direction: row;
 `,[b(`tabs-bar`,`
 width: 2px;
 right: 0;
 transition:
 top .2s var(--n-bezier),
 max-height .2s var(--n-bezier),
 background-color .3s var(--n-bezier);
 `),b(`tabs-tab`,`
 padding: var(--n-tab-padding-vertical); 
 `)]),R(`right`,`
 flex-direction: row-reverse;
 `,[b(`tab-pane`,`
 padding: var(--n-pane-padding-left) var(--n-pane-padding-top) var(--n-pane-padding-right) var(--n-pane-padding-bottom);
 `),b(`tabs-bar`,`
 left: 0;
 `)]),R(`bottom`,`
 flex-direction: column-reverse;
 justify-content: flex-end;
 `,[b(`tab-pane`,`
 padding: var(--n-pane-padding-bottom) var(--n-pane-padding-right) var(--n-pane-padding-top) var(--n-pane-padding-left);
 `),b(`tabs-bar`,`
 top: 0;
 `)]),b(`tabs-rail`,`
 position: relative;
 padding: 3px;
 border-radius: var(--n-tab-border-radius);
 width: 100%;
 background-color: var(--n-color-segment);
 transition: background-color .3s var(--n-bezier);
 display: flex;
 align-items: center;
 `,[b(`tabs-capsule`,`
 border-radius: var(--n-tab-border-radius);
 position: absolute;
 left: 0;
 top: 0;
 pointer-events: none;
 background-color: var(--n-tab-color-segment);
 box-shadow: 0 1px 3px 0 rgba(0, 0, 0, .08);
 transition: transform 0.3s var(--n-bezier);
 `),b(`tabs-tab-wrapper`,`
 flex-basis: 0;
 flex-grow: 1;
 display: flex;
 align-items: center;
 justify-content: center;
 `,[b(`tabs-tab`,`
 overflow: hidden;
 border-radius: var(--n-tab-border-radius);
 width: 100%;
 display: flex;
 align-items: center;
 justify-content: center;
 `,[R(`active`,`
 font-weight: var(--n-font-weight-strong);
 color: var(--n-tab-text-color-active);
 `),w(`&:hover`,`
 color: var(--n-tab-text-color-hover);
 `)])])]),R(`flex`,[b(`tabs-nav`,`
 width: 100%;
 position: relative;
 `,[b(`tabs-wrapper`,`
 width: 100%;
 `,[b(`tabs-tab`,`
 margin-right: 0;
 `)])])]),b(`tabs-nav`,`
 box-sizing: border-box;
 line-height: 1.5;
 display: flex;
 transition: border-color .3s var(--n-bezier);
 `,[z(`prefix, suffix`,`
 display: flex;
 align-items: center;
 `),z(`prefix`,`padding-right: 16px;`),z(`suffix`,`padding-left: 16px;`)]),R(`top, bottom`,[w(`>`,[b(`tabs-nav`,[b(`tabs-nav-scroll-wrapper`,[w(`&::before`,`
 top: 0;
 bottom: 0;
 left: 0;
 width: 20px;
 `),w(`&::after`,`
 top: 0;
 bottom: 0;
 right: 0;
 width: 20px;
 `),R(`shadow-start`,[w(`&::before`,`
 box-shadow: inset 10px 0 8px -8px rgba(0, 0, 0, .12);
 `)]),R(`shadow-end`,[w(`&::after`,`
 box-shadow: inset -10px 0 8px -8px rgba(0, 0, 0, .12);
 `)])])])])]),R(`left, right`,[b(`tabs-nav-scroll-content`,`
 flex-direction: column;
 `),w(`>`,[b(`tabs-nav`,[b(`tabs-nav-scroll-wrapper`,[w(`&::before`,`
 top: 0;
 left: 0;
 right: 0;
 height: 20px;
 `),w(`&::after`,`
 bottom: 0;
 left: 0;
 right: 0;
 height: 20px;
 `),R(`shadow-start`,[w(`&::before`,`
 box-shadow: inset 0 10px 8px -8px rgba(0, 0, 0, .12);
 `)]),R(`shadow-end`,[w(`&::after`,`
 box-shadow: inset 0 -10px 8px -8px rgba(0, 0, 0, .12);
 `)])])])])]),b(`tabs-nav-scroll-wrapper`,`
 flex: 1;
 position: relative;
 overflow: hidden;
 `,[b(`tabs-nav-y-scroll`,`
 height: 100%;
 width: 100%;
 overflow-y: auto; 
 scrollbar-width: none;
 `,[w(`&::-webkit-scrollbar, &::-webkit-scrollbar-track-piece, &::-webkit-scrollbar-thumb`,`
 width: 0;
 height: 0;
 display: none;
 `)]),w(`&::before, &::after`,`
 transition: box-shadow .3s var(--n-bezier);
 pointer-events: none;
 content: "";
 position: absolute;
 z-index: 1;
 `),w(`&.transition-disabled`,[w(`&::before, &::after`,`
 transition: none;
 `)])]),b(`tabs-nav-scroll-content`,`
 display: flex;
 position: relative;
 min-width: 100%;
 min-height: 100%;
 width: fit-content;
 box-sizing: border-box;
 `),b(`tabs-wrapper`,`
 display: inline-flex;
 flex-wrap: nowrap;
 position: relative;
 `),b(`tabs-tab-wrapper`,`
 display: flex;
 flex-wrap: nowrap;
 flex-shrink: 0;
 flex-grow: 0;
 `),b(`tabs-tab`,`
 cursor: pointer;
 white-space: nowrap;
 flex-wrap: nowrap;
 display: inline-flex;
 align-items: center;
 color: var(--n-tab-text-color);
 font-size: var(--n-tab-font-size);
 background-clip: padding-box;
 padding: var(--n-tab-padding);
 transition:
 box-shadow .3s var(--n-bezier),
 color .3s var(--n-bezier),
 background-color .3s var(--n-bezier),
 border-color .3s var(--n-bezier);
 `,[R(`disabled`,{cursor:`not-allowed`}),z(`close`,`
 margin-inline-start: 6px;
 transition:
 background-color .3s var(--n-bezier),
 color .3s var(--n-bezier);
 `),z(`label`,`
 display: flex;
 align-items: center;
 z-index: 1;
 `)]),b(`tabs-bar`,`
 position: absolute;
 bottom: 0;
 height: 2px;
 border-radius: 1px;
 background-color: var(--n-bar-color);
 transition:
 left .2s var(--n-bezier),
 max-width .2s var(--n-bezier),
 opacity .3s var(--n-bezier),
 background-color .3s var(--n-bezier);
 `,[w(`&.transition-disabled`,`
 transition: none;
 `),R(`disabled`,`
 background-color: var(--n-tab-text-color-disabled)
 `)]),b(`tabs-pane-wrapper`,`
 position: relative;
 overflow: hidden;
 transition: max-height .2s var(--n-bezier);
 `),b(`tab-pane`,`
 color: var(--n-pane-text-color);
 width: 100%;
 transition:
 color .3s var(--n-bezier),
 background-color .3s var(--n-bezier),
 opacity .2s var(--n-bezier);
 left: 0;
 right: 0;
 top: 0;
 `,[w(`&.next-transition-leave-active, &.prev-transition-leave-active, &.next-transition-enter-active, &.prev-transition-enter-active`,`
 transition:
 color .3s var(--n-bezier),
 background-color .3s var(--n-bezier),
 transform .2s var(--n-bezier),
 opacity .2s var(--n-bezier);
 `),w(`&.next-transition-leave-active, &.prev-transition-leave-active`,`
 position: absolute;
 `),w(`&.next-transition-enter-from, &.prev-transition-leave-to`,`
 transform: translateX(32px);
 opacity: 0;
 `),w(`&.next-transition-leave-to, &.prev-transition-enter-from`,`
 transform: translateX(-32px);
 opacity: 0;
 `),w(`&.next-transition-leave-from, &.next-transition-enter-to, &.prev-transition-leave-from, &.prev-transition-enter-to`,`
 transform: translateX(0);
 opacity: 1;
 `)]),b(`tabs-tab-pad`,`
 box-sizing: border-box;
 width: var(--n-tab-gap);
 flex-grow: 0;
 flex-shrink: 0;
 `),R(`line-type, bar-type`,[b(`tabs-tab`,`
 font-weight: var(--n-tab-font-weight);
 box-sizing: border-box;
 vertical-align: bottom;
 `,[w(`&:hover`,{color:`var(--n-tab-text-color-hover)`}),R(`active`,`
 color: var(--n-tab-text-color-active);
 font-weight: var(--n-tab-font-weight-active);
 `),R(`disabled`,{color:`var(--n-tab-text-color-disabled)`})])]),b(`tabs-nav`,[z(`prefix, suffix`,`
 border-color: var(--n-tab-border-color);
 `),b(`tabs-nav-scroll-content`,`
 border-color: var(--n-tab-border-color);
 `),R(`line-type`,[R(`top`,[z(`prefix, suffix`,`
 border-bottom: 1px solid var(--n-tab-border-color);
 `),b(`tabs-nav-scroll-content`,`
 border-bottom: 1px solid var(--n-tab-border-color);
 `),b(`tabs-bar`,`
 bottom: -1px;
 `)]),R(`left`,[z(`prefix, suffix`,`
 border-right: 1px solid var(--n-tab-border-color);
 `),b(`tabs-nav-scroll-content`,`
 border-right: 1px solid var(--n-tab-border-color);
 `),b(`tabs-bar`,`
 right: -1px;
 `)]),R(`right`,[z(`prefix, suffix`,`
 border-left: 1px solid var(--n-tab-border-color);
 `),b(`tabs-nav-scroll-content`,`
 border-left: 1px solid var(--n-tab-border-color);
 `),b(`tabs-bar`,`
 left: -1px;
 `)]),R(`bottom`,[z(`prefix, suffix`,`
 border-top: 1px solid var(--n-tab-border-color);
 `),b(`tabs-nav-scroll-content`,`
 border-top: 1px solid var(--n-tab-border-color);
 `),b(`tabs-bar`,`
 top: -1px;
 `)]),z(`prefix, suffix`,`
 transition: border-color .3s var(--n-bezier);
 `),b(`tabs-nav-scroll-content`,`
 transition: border-color .3s var(--n-bezier);
 `),b(`tabs-bar`,`
 border-radius: 0;
 `)]),R(`card-type`,[z(`prefix, suffix`,`
 transition: border-color .3s var(--n-bezier);
 `),b(`tabs-pad`,`
 flex-grow: 1;
 transition: border-color .3s var(--n-bezier);
 `),b(`tabs-tab-pad`,`
 transition: border-color .3s var(--n-bezier);
 `),b(`tabs-tab`,`
 font-weight: var(--n-tab-font-weight);
 border: 1px solid var(--n-tab-border-color);
 background-color: var(--n-tab-color);
 box-sizing: border-box;
 position: relative;
 vertical-align: bottom;
 display: flex;
 justify-content: space-between;
 font-size: var(--n-tab-font-size);
 color: var(--n-tab-text-color);
 `,[R(`addable`,`
 padding-left: 8px;
 padding-right: 8px;
 font-size: 16px;
 justify-content: center;
 `,[z(`height-placeholder`,`
 width: 0;
 font-size: var(--n-tab-font-size);
 `),te(`disabled`,[w(`&:hover`,`
 color: var(--n-tab-text-color-hover);
 `)])]),R(`closable`,`padding-inline-end: 8px;`),R(`active`,`
 background-color: #0000;
 font-weight: var(--n-tab-font-weight-active);
 color: var(--n-tab-text-color-active);
 `),R(`disabled`,`color: var(--n-tab-text-color-disabled);`)])]),R(`left, right`,`
 flex-direction: column; 
 `,[z(`prefix, suffix`,`
 padding: var(--n-tab-padding-vertical);
 `),b(`tabs-wrapper`,`
 flex-direction: column;
 `),b(`tabs-tab-wrapper`,`
 flex-direction: column;
 `,[b(`tabs-tab-pad`,`
 height: var(--n-tab-gap-vertical);
 width: 100%;
 `)])]),R(`top`,[R(`card-type`,[b(`tabs-scroll-padding`,`border-bottom: 1px solid var(--n-tab-border-color);`),z(`prefix, suffix`,`
 border-bottom: 1px solid var(--n-tab-border-color);
 `),b(`tabs-tab`,`
 border-top-left-radius: var(--n-tab-border-radius);
 border-top-right-radius: var(--n-tab-border-radius);
 `,[R(`active`,`
 border-bottom: 1px solid #0000;
 `)]),b(`tabs-tab-pad`,`
 border-bottom: 1px solid var(--n-tab-border-color);
 `),b(`tabs-pad`,`
 border-bottom: 1px solid var(--n-tab-border-color);
 `)])]),R(`left`,[R(`card-type`,[b(`tabs-scroll-padding`,`border-right: 1px solid var(--n-tab-border-color);`),z(`prefix, suffix`,`
 border-right: 1px solid var(--n-tab-border-color);
 `),b(`tabs-tab`,`
 border-top-left-radius: var(--n-tab-border-radius);
 border-bottom-left-radius: var(--n-tab-border-radius);
 `,[R(`active`,`
 border-right: 1px solid #0000;
 `)]),b(`tabs-tab-pad`,`
 border-right: 1px solid var(--n-tab-border-color);
 `),b(`tabs-pad`,`
 border-right: 1px solid var(--n-tab-border-color);
 `)])]),R(`right`,[R(`card-type`,[b(`tabs-scroll-padding`,`border-left: 1px solid var(--n-tab-border-color);`),z(`prefix, suffix`,`
 border-left: 1px solid var(--n-tab-border-color);
 `),b(`tabs-tab`,`
 border-top-right-radius: var(--n-tab-border-radius);
 border-bottom-right-radius: var(--n-tab-border-radius);
 `,[R(`active`,`
 border-left: 1px solid #0000;
 `)]),b(`tabs-tab-pad`,`
 border-left: 1px solid var(--n-tab-border-color);
 `),b(`tabs-pad`,`
 border-left: 1px solid var(--n-tab-border-color);
 `)])]),R(`bottom`,[R(`card-type`,[b(`tabs-scroll-padding`,`border-top: 1px solid var(--n-tab-border-color);`),z(`prefix, suffix`,`
 border-top: 1px solid var(--n-tab-border-color);
 `),b(`tabs-tab`,`
 border-bottom-left-radius: var(--n-tab-border-radius);
 border-bottom-right-radius: var(--n-tab-border-radius);
 `,[R(`active`,`
 border-top: 1px solid #0000;
 `)]),b(`tabs-tab-pad`,`
 border-top: 1px solid var(--n-tab-border-color);
 `),b(`tabs-pad`,`
 border-top: 1px solid var(--n-tab-border-color);
 `)])])]),b(`tabs-scroll-button`,[R(`start`,`
 padding-left: 10px;
 padding-right: 6px;
 `),R(`end`,`
 padding-right: 10px;
 padding-left: 6px;
 `),R(`up`,`
 padding-bottom: 10px;
 `),R(`down`,`
 padding-top: 10px;
 `)])]),Re=m({name:`TabsButton`,props:{type:{type:String,default:`next`},mergedClsPrefix:{type:String,required:!0},vertical:Boolean,disabled:Boolean,rtl:Boolean,theme:Object,themeOverrides:Object,onClick:Function},setup(e){return{handleClick:()=>{e.disabled||e.onClick?.(e.type)}}},render(){let{mergedClsPrefix:e,disabled:t,type:n,vertical:r,rtl:i,theme:a,themeOverrides:o,handleClick:s}=this,c=n===`next`,l=r?c:i?!c:c;return f(),y(N,{text:!0,disabled:t,size:`small`,theme:a,themeOverrides:o,onClick:s,class:j([`${e}-tabs-scroll-button`,!r&&n===`prev`&&`${e}-tabs-scroll-button--start`,!r&&n===`next`&&`${e}-tabs-scroll-button--end`,r&&n===`prev`&&`${e}-tabs-scroll-button--up`,r&&n===`next`&&`${e}-tabs-scroll-button--down`])},{icon:()=>(f(),y(W,{clsPrefix:e,style:h(r?{transform:`rotate(90deg)`}:void 0)},{default:()=>l?(f(),y(ue,{key:1})):(f(),y(De,{key:2}))},1032,[`clsPrefix`,`style`]))},1032,[`disabled`,`theme`,`themeOverrides`,`onClick`,`class`])}}),ze=we,Be={...S.props,value:[String,Number],defaultValue:[String,Number],trigger:{type:String,default:`click`},type:{type:String,default:`bar`},closable:Boolean,justifyContent:String,size:String,placement:{type:String,default:`top`},tabStyle:[String,Object],tabClass:String,addTabStyle:[String,Object],addTabClass:String,barWidth:Number,paneClass:String,paneStyle:[String,Object],paneWrapperClass:String,paneWrapperStyle:[String,Object],addable:[Boolean,Object],tabsPadding:{type:Number,default:0},animated:Boolean,onBeforeLeave:Function,onAdd:Function,"onUpdate:value":[Function,Array],onUpdateValue:[Function,Array],onClose:[Function,Array],labelSize:String,activeName:[String,Number],onActiveNameChange:[Function,Array],showScrollButton:Boolean,centerActiveTab:Boolean},Ve=m({name:`Tabs`,props:Be,slots:Object,setup(e,{slots:t}){let{mergedClsPrefixRef:i,inlineThemeDisabled:o,mergedComponentPropsRef:s,mergedRtlRef:c}=re(e),l=I(`Tabs`,c,i),d=n(()=>{let{placement:t}=e;return t===`start`?l?.value?`right`:`left`:t===`end`?l?.value?`left`:`right`:t}),f=S(`Tabs`,`-tabs`,Le,Ae,e,i),m=a(null),h=a(null),y=a(null),b=a(null),x=a(null),C=a(null),w=a(null),E=a(!0),O=a(!0),k=le(e,[`labelSize`,`size`]),A=n(()=>k.value?k.value:s?.value?.Tabs?.size||`medium`),j=le(e,[`activeName`,`value`]),M=a(j.value??e.defaultValue??(t.default?ie(t.default())[0]?.props?.name:null)),N=ce(j,M),P={id:0},L=n(()=>{if(e.justifyContent&&e.type!==`card`)return{display:`flex`,justifyContent:e.justifyContent}});v(N,()=>{P.id=0,B(),g(()=>{V()})});function R(){let{value:e}=N;return e===null?null:m.value?.querySelector(`[data-name="${e}"]`)}function ee(t){if(e.type===`card`)return;let{value:n}=y;if(!n)return;let r=n.style.opacity===`0`;if(t){let a=`${i.value}-tabs-bar--disabled`,{barWidth:o}=e,s=d.value;if(t.dataset.disabled===`true`?n.classList.add(a):n.classList.remove(a),[`top`,`bottom`].includes(s)){if(z([`top`,`maxHeight`,`height`]),typeof o==`number`&&t.offsetWidth>=o){let e=Math.floor((t.offsetWidth-o)/2)+t.offsetLeft;n.style.left=`${e}px`,n.style.maxWidth=`${o}px`}else n.style.left=`${t.offsetLeft}px`,n.style.maxWidth=`${t.offsetWidth}px`;n.style.width=`8192px`,r&&(n.style.transition=`none`),n.offsetWidth,r&&(n.style.transition=``,n.style.opacity=`1`)}else{if(z([`left`,`maxWidth`,`width`]),typeof o==`number`&&t.offsetHeight>=o){let e=Math.floor((t.offsetHeight-o)/2)+t.offsetTop;n.style.top=`${e}px`,n.style.maxHeight=`${o}px`}else n.style.top=`${t.offsetTop}px`,n.style.maxHeight=`${t.offsetHeight}px`;n.style.height=`8192px`,r&&(n.style.transition=`none`),n.offsetHeight,r&&(n.style.transition=``,n.style.opacity=`1`)}}}function te(){if(e.type===`card`)return;let{value:t}=y;t&&(t.style.opacity=`0`)}function z(e){let{value:t}=y;if(t)for(let n of e)t.style[n]=``}function B(){if(e.type===`card`)return;let t=R();t?ee(t):te()}function ne(e,t,n,r){let i=e.getBoundingClientRect(),a=t.getBoundingClientRect(),o=n?`left`:`top`,s=n?`right`:`bottom`,c=0;r?c=(a[o]+a[s])/2-(i[o]+i[s])/2:a[o]<i[o]?c=a[o]-i[o]:a[s]>i[s]&&(c=a[s]-i[s]),c!==0&&e.scrollBy({[o]:c,behavior:`smooth`})}function V(){let t=[`top`,`bottom`].includes(d.value),n=R();if(n){if(t){let r=C.value?.$el;if(!r)return;ne(r,n,t,e.centerActiveTab)}else{let{value:r}=w;if(!r)return;ne(r,n,t,e.centerActiveTab)}}}let H=a(null),U=0,W=null;function G(e){let t=H.value;if(t){U=e.getBoundingClientRect().height;let n=`${U}px`,r=()=>{t.style.height=n,t.style.maxHeight=n};W?(r(),W(),W=null):W=r}}function ae(e){let t=H.value;if(t){let n=e.getBoundingClientRect().height,r=()=>{document.body.offsetHeight,t.style.maxHeight=`${n}px`,t.style.height=`${Math.max(U,n)}px`};W?(W(),W=null,r()):W=r}}function se(){let t=H.value;if(t){t.style.maxHeight=``,t.style.height=``;let{paneWrapperStyle:n}=e;if(typeof n==`string`)t.style.cssText=n;else if(n){let{maxHeight:e,height:r}=n;e!==void 0&&(t.style.maxHeight=e),r!==void 0&&(t.style.height=r)}}}let ue={value:[]},de=a(`next`);function fe(e){let t=N.value,n=`next`;for(let r of ue.value){if(r===t)break;if(r===e){n=`prev`;break}}de.value=n,pe(e)}function pe(t){let{onActiveNameChange:n,onUpdateValue:r,"onUpdate:value":i}=e;n&&T(n,t),r&&T(r,t),i&&T(i,t),M.value=t}function me(t){let{onClose:n}=e;n&&T(n,t)}function he(e){if([`top`,`bottom`].includes(d.value)){let{value:t}=C;if(!t)return;let n=t.$el;if(!n)return;let r=n.offsetWidth,i=!!l?.value,a=e===`next`?r:-r;n.scrollBy({left:i?-a:a,behavior:`smooth`})}else{let{value:t}=w;if(!t)return;let n=t.offsetHeight,r=e===`next`?t.scrollTop+n:t.scrollTop-n;t.scrollTo({top:r,left:0,behavior:`smooth`})}}let ge=!0;function q(){let{value:e}=y;if(!e)return;ge&&=!1;let t=`transition-disabled`;e.classList.add(t),B(),e.classList.remove(t)}let J=a(null);function Y({transitionDisabled:e}){let t=m.value;if(!t)return;e&&t.classList.add(`transition-disabled`);let n=R();n&&J.value&&(J.value.style.width=`${n.offsetWidth}px`,J.value.style.height=`${n.offsetHeight}px`,J.value.style.transform=`translate(${n.offsetLeft}px, ${n.offsetTop}px)`,e&&J.value.offsetWidth),e&&t.classList.remove(`transition-disabled`)}v([N],()=>{e.type===`segment`&&g(()=>{Y({transitionDisabled:!1})})}),p(()=>{e.type===`segment`&&Y({transitionDisabled:!0})});let _e=0;function ve(t){if(t.contentRect.width===0&&t.contentRect.height===0||_e===t.contentRect.width)return;_e=t.contentRect.width;let{type:n}=e;(n===`line`||n===`bar`)&&(ge||e.justifyContent?.startsWith(`space`))&&q(),n!==`segment`&&$(Ce())}let ye=ze(ve,64);function be(){let{type:t}=e;t===`line`||t===`bar`?q():t===`segment`&&Y({transitionDisabled:!0})}v([()=>e.justifyContent,()=>e.size],()=>{g(()=>{(e.type===`line`||e.type===`bar`)&&q()})}),v([d,()=>l?.value],()=>{g(()=>{be(),$(Ce(),{instantly:!0})})}),v(()=>e.type,()=>{g(()=>{let e=h.value;e&&(e.classList.add(`transition-disabled`),be(),e.offsetWidth,e.classList.remove(`transition-disabled`))})});let X=a(!1);function Z(e){let{target:t,contentRect:{width:n,height:r}}=e,i=t.parentElement.parentElement.offsetWidth,a=t.parentElement.parentElement.offsetHeight,o=d.value;if(!X.value)o===`top`||o===`bottom`?i<n&&(X.value=!0):a<r&&(X.value=!0);else{let{value:e}=x;if(!e)return;o===`top`||o===`bottom`?i-n>e.$el.offsetWidth&&(X.value=!1):a-r>e.$el.offsetHeight&&(X.value=!1)}$(C.value?.$el||null)}let xe=ze(Z,64);function Se(){let{onAdd:t}=e;t&&t()}let Q=a(!1);function Ce(){let e=d.value;return(e===`top`||e===`bottom`?C.value?.$el:w.value)||null}function $(e,t={instantly:!1}){if(!e)return;let n=t.instantly?b.value:null;n&&n.classList.add(`transition-disabled`);let r=d.value;if(r===`top`||r===`bottom`){let{scrollLeft:t,scrollWidth:n,offsetWidth:r}=e,i=Math.abs(t);E.value=i<=1,O.value=i+r>=n-1,Q.value=r<n-1}else{let{scrollTop:t,scrollHeight:n,offsetHeight:r}=e;E.value=t<=1,O.value=t+r>=n-1,Q.value=r<n-1}n&&(n.offsetWidth,n.classList.remove(`transition-disabled`))}let we=ze(e=>{$(e.target)},64);_(je,{triggerRef:r(e,`trigger`),tabStyleRef:r(e,`tabStyle`),tabClassRef:r(e,`tabClass`),addTabStyleRef:r(e,`addTabStyle`),addTabClassRef:r(e,`addTabClass`),paneClassRef:r(e,`paneClass`),paneStyleRef:r(e,`paneStyle`),mergedClsPrefixRef:i,typeRef:r(e,`type`),closableRef:r(e,`closable`),valueRef:N,tabChangeIdRef:P,onBeforeLeaveRef:r(e,`onBeforeLeave`),activateTab:fe,handleClose:me,handleAdd:Se}),oe(()=>{B(),V()}),u(()=>{let{value:e}=b;if(!e)return;let{value:t}=i,n=`${t}-tabs-nav-scroll-wrapper--shadow-start`,r=`${t}-tabs-nav-scroll-wrapper--shadow-end`;E.value?e.classList.remove(n):e.classList.add(n),O.value?e.classList.remove(r):e.classList.add(r)});let Te={syncBarPosition:()=>{B()},scrollToCurrentTab:()=>{V()}},Ee=()=>{Y({transitionDisabled:!0})},De=n(()=>{let{value:t}=A,{type:n}=e,r=`${t}${{card:`Card`,bar:`Bar`,line:`Line`,segment:`Segment`}[n]}`,{self:{barColor:i,closeIconColor:a,closeIconColorHover:o,closeIconColorPressed:s,tabColor:c,tabBorderColor:l,paneTextColor:u,tabFontWeight:d,tabBorderRadius:p,tabFontWeightActive:m,colorSegment:h,fontWeightStrong:g,tabColorSegment:_,closeSize:v,closeIconSize:y,closeColorHover:b,closeColorPressed:x,closeBorderRadius:S,[F(`panePadding`,t)]:C,[F(`tabPadding`,r)]:w,[F(`tabPaddingVertical`,r)]:T,[F(`tabGap`,r)]:E,[F(`tabGap`,`${r}Vertical`)]:D,[F(`tabTextColor`,n)]:O,[F(`tabTextColorActive`,n)]:k,[F(`tabTextColorHover`,n)]:j,[F(`tabTextColorDisabled`,n)]:M,[F(`tabFontSize`,t)]:N},common:{cubicBezierEaseInOut:P}}=f.value;return{"--n-bezier":P,"--n-color-segment":h,"--n-bar-color":i,"--n-tab-font-size":N,"--n-tab-text-color":O,"--n-tab-text-color-active":k,"--n-tab-text-color-disabled":M,"--n-tab-text-color-hover":j,"--n-pane-text-color":u,"--n-tab-border-color":l,"--n-tab-border-radius":p,"--n-close-size":v,"--n-close-icon-size":y,"--n-close-color-hover":b,"--n-close-color-pressed":x,"--n-close-border-radius":S,"--n-close-icon-color":a,"--n-close-icon-color-hover":o,"--n-close-icon-color-pressed":s,"--n-tab-color":c,"--n-tab-font-weight":d,"--n-tab-font-weight-active":m,"--n-tab-padding":w,"--n-tab-padding-vertical":T,"--n-tab-gap":E,"--n-tab-gap-vertical":D,"--n-pane-padding-left":K(C,`left`),"--n-pane-padding-right":K(C,`right`),"--n-pane-padding-top":K(C,`top`),"--n-pane-padding-bottom":K(C,`bottom`),"--n-font-weight-strong":g,"--n-tab-color-segment":_}}),Oe=o?D(`tabs`,n(()=>`${A.value[0]}${e.type[0]}`),De,e):void 0;return{mergedClsPrefix:i,mergedValue:N,renderedNames:new Set,segmentCapsuleElRef:J,tabsPaneWrapperRef:H,tabsElRef:m,selfElRef:h,barElRef:y,addTabInstRef:x,xScrollInstRef:C,scrollWrapperElRef:b,addTabFixed:X,tabWrapperStyle:L,handleNavResize:ye,mergedSize:A,handleScroll:we,handleTabsResize:xe,cssVars:o?void 0:De,themeClass:Oe?.themeClass,animationDirection:de,renderNameListRef:ue,yScrollElRef:w,handleSegmentResize:Ee,onAnimationBeforeLeave:G,onAnimationEnter:ae,onAnimationAfterEnter:se,onRender:Oe?.onRender,startReachedRef:E,endReachedRef:O,isOverflow:Q,handleButtonClick:he,mergedTheme:f,rtlEnabled:l,mergedPlacement:d,...Te}},render(){let{mergedClsPrefix:e,type:t,mergedPlacement:n,addTabFixed:r,addable:a,mergedSize:o,renderNameListRef:l,onRender:u,paneWrapperClass:p,paneWrapperStyle:m,startReachedRef:g,endReachedRef:_,isOverflow:v,showScrollButton:b,handleButtonClick:x,mergedTheme:S,rtlEnabled:w,$slots:{default:T,prefix:E,suffix:D}}=this;u?.();let O=T?ie(T()).filter(e=>e.type.__TAB_PANE__===!0):[],k=T?ie(T()).filter(e=>e.type.__TAB__===!0):[],A=!k.length,M=t===`card`,N=t===`segment`,P=!M&&!N&&this.justifyContent;l.value=[];let F=()=>{let t=(f(),c(`div`,{style:h(this.tabWrapperStyle),class:j(`${e}-tabs-wrapper`)},[P?L(()=>null):(f(),c(`div`,{key:1,class:j(`${e}-tabs-scroll-padding`),style:h(n===`top`||n===`bottom`?{width:`${this.tabsPadding}px`}:{height:`${this.tabsPadding}px`})},null,6)),A?(f(),c(i,{key:2},[L(()=>O.map((e,t)=>(l.value.push(e.props.name),Ge((f(),y(Ie,d(e.props,{internalCreatedByPane:!0,internalLeftPadded:t!==0&&(!P||P===`center`||P===`start`||P===`end`)}),ee(e.children?{default:e.children.tab}:void 0),1040,[`internalLeftPadded`]))))))],64)):(f(),c(i,{key:3},[L(()=>k.map((e,t)=>(l.value.push(e.props.name),Ge(t!==0&&!P?We(e):e))))],64)),!r&&a&&M?(f(),c(i,{key:4},[L(()=>Ue(a,(A?O.length:k.length)!==0))],64)):L(()=>null),P?L(()=>null):(f(),c(`div`,{key:7,class:j(`${e}-tabs-scroll-padding`),style:h({width:`${this.tabsPadding}px`})},null,6)),M?L(()=>null):(f(),c(`div`,{key:9,ref:`barElRef`,class:j(`${e}-tabs-bar`)},null,2))],6));return f(),c(`div`,{ref:`tabsElRef`,class:j(`${e}-tabs-nav-scroll-content`)},[M&&a?(f(),y(G,{key:0,onResize:this.handleTabsResize},{default:()=>t},1032,[`onResize`])):(f(),c(i,{key:1},[L(()=>t)],64)),M?(f(),c(`div`,{key:2,class:j(`${e}-tabs-pad`)},null,2)):L(()=>null)],2)},I=N?`top`:n;return f(),c(`div`,{ref:`selfElRef`,class:j([`${e}-tabs`,this.themeClass,`${e}-tabs--${t}-type`,`${e}-tabs--${o}-size`,P&&`${e}-tabs--flex`,`${e}-tabs--${I}`,w&&`${e}-tabs--rtl`]),style:h(this.cssVars)},[s(`div`,{class:j([`${e}-tabs-nav--${t}-type`,`${e}-tabs-nav--${I}`,`${e}-tabs-nav`])},[L(()=>C(E,t=>t&&(f(),c(`div`,{class:j(`${e}-tabs-nav__prefix`)},[L(()=>t)],2)))),N?(f(),y(G,{key:0,onResize:this.handleSegmentResize},{default:()=>(f(),c(`div`,{class:j(`${e}-tabs-rail`),ref:`tabsElRef`},[s(`div`,{class:j(`${e}-tabs-capsule`),ref:`segmentCapsuleElRef`},[s(`div`,{class:j(`${e}-tabs-wrapper`)},[s(`div`,{class:j(`${e}-tabs-tab`)},null,2)],2)],2),A?(f(),c(i,{key:0},[L(()=>O.map((e,t)=>(l.value.push(e.props.name),f(),y(Ie,d(e.props,{internalCreatedByPane:!0,internalLeftPadded:t!==0}),ee(e.children?{default:e.children.tab}:void 0),1040,[`internalLeftPadded`]))))],64)):(f(),c(i,{key:1},[L(()=>k.map((e,t)=>(l.value.push(e.props.name),t===0?e:We(e))))],64))],2))},1032,[`onResize`])):(f(),c(i,{key:1},[L(()=>b&&v&&(f(),y(Re,{mergedClsPrefix:e,type:`prev`,vertical:I===`left`||I===`right`,disabled:g,rtl:!!w,theme:S.peers.Button,themeOverrides:S.peerOverrides.Button,onClick:x},null,8,[`mergedClsPrefix`,`vertical`,`disabled`,`rtl`,`theme`,`themeOverrides`,`onClick`]))),(f(),y(G,{onResize:this.handleNavResize},{default:()=>(f(),c(`div`,{class:j(`${e}-tabs-nav-scroll-wrapper`),ref:`scrollWrapperElRef`},[[`top`,`bottom`].includes(I)?(f(),y(Ee,{key:0,ref:`xScrollInstRef`,onScroll:this.handleScroll},{default:F},1032,[`onScroll`])):(f(),c(`div`,{key:1,class:j(`${e}-tabs-nav-y-scroll`),onScroll:this.handleScroll,ref:`yScrollElRef`},[L(()=>F())],42,[`onScroll`]))],2))},1032,[`onResize`])),L(()=>b&&v&&(f(),y(Re,{mergedClsPrefix:e,type:`next`,vertical:I===`left`||I===`right`,disabled:_,rtl:!!w,theme:S.peers.Button,themeOverrides:S.peerOverrides.Button,onClick:x},null,8,[`mergedClsPrefix`,`vertical`,`disabled`,`rtl`,`theme`,`themeOverrides`,`onClick`])))],64)),r&&a&&M?(f(),c(i,{key:2},[L(()=>Ue(a,!0))],64)):L(()=>null),L(()=>C(D,t=>t&&(f(),c(`div`,{class:j(`${e}-tabs-nav__suffix`)},[L(()=>t)],2))))],2),L(()=>A&&(this.animated&&(I===`top`||I===`bottom`)?(f(),c(`div`,{key:1,ref:`tabsPaneWrapperRef`,style:h(m),class:j([`${e}-tabs-pane-wrapper`,p])},[L(()=>He(O,this.mergedValue,this.renderedNames,this.onAnimationBeforeLeave,this.onAnimationEnter,this.onAnimationAfterEnter,this.animationDirection))],6)):He(O,this.mergedValue,this.renderedNames)))],6)}});function He(t,n,r,i,a,o,s){let c=[];return t.forEach(t=>{let{name:i,displayDirective:a,"display-directive":o}=t.props,s=e=>a===e||o===e,l=n===i;if(t.key!==void 0&&(t.key=i),l||s(`show`)||s(`show:lazy`)&&r.has(i)){r.has(i)||r.add(i);let n=!s(`if`);c.push(n?e(t,[[M,l]]):t)}}),s?(f(),y(B,{name:`${s}-transition`,onBeforeLeave:i,onEnter:a,onAfterEnter:o},{default:()=>c},1032,[`name`,`onBeforeLeave`,`onEnter`,`onAfterEnter`])):c}function Ue(e,t){return f(),y(Ie,{ref:`addTabInstRef`,key:`__addable`,name:`__addable`,internalCreatedByPane:!0,internalAddable:!0,internalLeftPadded:t,disabled:typeof e==`object`&&e.disabled},null,8,[`internalLeftPadded`,`disabled`])}function We(e){let n=t(e);return n.props?n.props.internalLeftPadded=!0:n.props={internalLeftPadded:!0},n}function Ge(e){return Array.isArray(e.dynamicProps)?e.dynamicProps.includes(`internalLeftPadded`)||e.dynamicProps.push(`internalLeftPadded`):e.dynamicProps=[`internalLeftPadded`],e}export{Ne as n,Ve as t};
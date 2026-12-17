import{Ct as e,L as t,Lt as n,M as r,Mt as i,Q as a,R as o,V as s,X as c,bt as l,et as u,it as d,lt as f,q as p,tn as m,ut as h,yt as g,z as _}from"./client-BEiZIFW6.js";import{$t as v,H as y,Qt as b,R as x,U as S,V as C,W as w,_t as T,dt as E,fn as D,j as O,ln as k,mt as A,nn as j,pt as M,tn as N,wt as P,yt as F,z as I}from"./motion-BBb5TEae.js";import{C as L,D as R,E as ee,S as te,a as z,d as B,k as V,l as H,m as U,t as W,u as G}from"./event-C7kjqQ5b.js";import{i as K}from"./Follower-jooDhOTs.js";import{t as q}from"./use-merged-state-Bsrs1iY3.js";import{b as J,f as Y,u as X,y as Z}from"./index-DnT-O5Cs.js";function Q(e){let{modalColor:t,textColor1:n,textColor2:r,boxShadow3:i,lineHeight:a,fontWeightStrong:o,dividerColor:s,closeColorHover:c,closeColorPressed:l,closeIconColor:u,closeIconColorHover:d,closeIconColorPressed:f,borderRadius:p,primaryColorHover:m}=e;return{bodyPadding:`16px 24px`,borderRadius:p,headerPadding:`16px 24px`,footerPadding:`16px 24px`,color:t,textColor:r,titleTextColor:n,titleFontSize:`18px`,titleFontWeight:o,boxShadow:i,lineHeight:a,headerBorderBottom:`1px solid ${s}`,footerBorderTop:`1px solid ${s}`,closeIconColor:u,closeIconColorHover:d,closeIconColorPressed:f,closeSize:`22px`,closeIconSize:`18px`,closeColorHover:c,closeColorPressed:l,closeBorderRadius:p,resizableTriggerColorHover:m}}var ne=C({name:`Drawer`,common:w,peers:{Scrollbar:V},self:Q}),re=[`onMouseenter`,`onMouseleave`,`onMousedown`],ie={key:1,role:`none`},ae=p({name:`NDrawerContent`,inheritAttrs:!1,props:{blockScroll:Boolean,show:{type:Boolean,default:void 0},displayDirective:{type:String,required:!0},placement:{type:String,required:!0},contentClass:String,contentStyle:[Object,String],nativeScrollbar:{type:Boolean,required:!0},scrollbarProps:Object,trapFocus:{type:Boolean,default:!0},autoFocus:{type:Boolean,default:!0},showMask:{type:[Boolean,String],required:!0},maxWidth:Number,maxHeight:Number,minWidth:Number,minHeight:Number,resizable:Boolean,onClickoutside:Function,onAfterLeave:Function,onAfterEnter:Function,onEsc:Function},setup(e){let n=i(!!e.show),r=i(null),o=a(R),s=0,c=``,u=null,f=i(!1),p=i(!1),m=t(()=>e.placement===`top`||e.placement===`bottom`),{mergedClsPrefixRef:_,mergedRtlRef:v}=F(e),y=O(`Drawer`,v,_),b=j,x=e=>{p.value=!0,s=m.value?e.clientY:e.clientX,c=document.body.style.cursor,document.body.style.cursor=m.value?`ns-resize`:`ew-resize`,document.body.addEventListener(`mousemove`,A),document.body.addEventListener(`mouseleave`,b),document.body.addEventListener(`mouseup`,j)},S=()=>{u!==null&&(window.clearTimeout(u),u=null),p.value?f.value=!0:u=window.setTimeout(()=>{f.value=!0},300)},C=()=>{u!==null&&(window.clearTimeout(u),u=null),f.value=!1},{doUpdateHeight:w,doUpdateWidth:T}=o,E=t=>{let{maxWidth:n}=e;if(n&&t>n)return n;let{minWidth:r}=e;return r&&t<r?r:t},k=t=>{let{maxHeight:n}=e;if(n&&t>n)return n;let{minHeight:r}=e;return r&&t<r?r:t};function A(t){if(p.value){if(m.value){let n=r.value?.offsetHeight||0,i=s-t.clientY;n+=e.placement===`bottom`?i:-i,n=k(n),w(n),s=t.clientY}else{let n=r.value?.offsetWidth||0,i=s-t.clientX;n+=e.placement===`right`?i:-i,n=E(n),T(n),s=t.clientX}}}function j(){p.value&&(s=0,p.value=!1,document.body.style.cursor=c,document.body.removeEventListener(`mousemove`,A),document.body.removeEventListener(`mouseup`,j),document.body.removeEventListener(`mouseleave`,b))}l(()=>{e.show&&(n.value=!0)}),g(()=>e.show,e=>{e||j()}),d(()=>{j()});let M=t(()=>{let{show:t}=e,n=[[D,t]];return e.showMask||n.push([B,e.onClickoutside,void 0,{capture:!0}]),n});function N(){n.value=!1,e.onAfterLeave?.()}return Y(t(()=>e.blockScroll&&n.value)),h(ee,r),h(te,null),h(L,null),{bodyRef:r,rtlEnabled:y,mergedClsPrefix:o.mergedClsPrefixRef,isMounted:o.isMountedRef,mergedTheme:o.mergedThemeRef,displayed:n,transitionName:t(()=>({right:`slide-in-from-right-transition`,left:`slide-in-from-left-transition`,top:`slide-in-from-top-transition`,bottom:`slide-in-from-bottom-transition`})[e.placement]),handleAfterLeave:N,bodyDirectives:M,handleMousedownResizeTrigger:x,handleMouseenterResizeTrigger:S,handleMouseleaveResizeTrigger:C,isDragging:p,isHoverOnResizeTrigger:f}},render(){let{$slots:t,mergedClsPrefix:n}=this;return this.displayDirective===`show`||this.displayed||this.show?e((f(),s(`div`,ie,[(f(),_(J,{disabled:!this.showMask||!this.trapFocus,active:this.show,autoFocus:this.autoFocus,onEsc:this.onEsc},{default:()=>(f(),_(k,{name:this.transitionName,appear:this.isMounted,onAfterEnter:this.onAfterEnter,onAfterLeave:this.handleAfterLeave},{default:()=>e(c(`div`,u(this.$attrs,{role:`dialog`,ref:`bodyRef`,"aria-modal":`true`,class:[`${n}-drawer`,this.rtlEnabled&&`${n}-drawer--rtl`,`${n}-drawer--${this.placement}-placement`,this.isDragging&&`${n}-drawer--unselectable`,this.nativeScrollbar&&`${n}-drawer--native-scrollbar`]}),[this.resizable?(f(),s(`div`,{key:2,class:E([`${n}-drawer__resize-trigger`,(this.isDragging||this.isHoverOnResizeTrigger)&&`${n}-drawer__resize-trigger--hover`]),onMouseenter:this.handleMouseenterResizeTrigger,onMouseleave:this.handleMouseleaveResizeTrigger,onMousedown:this.handleMousedownResizeTrigger},null,42,re)):null,this.nativeScrollbar?(f(),s(`div`,{key:3,class:E([`${n}-drawer-content-wrapper`,this.contentClass]),style:m(this.contentStyle),role:`none`},[A(()=>t.default?.())],6)):(f(),_(z,u({key:4},this.scrollbarProps,{contentStyle:this.contentStyle,contentClass:[`${n}-drawer-content-wrapper`,this.contentClass],theme:this.mergedTheme.peers.Scrollbar,themeOverrides:this.mergedTheme.peerOverrides.Scrollbar}),M(t),1040,[`contentStyle`,`contentClass`,`theme`,`themeOverrides`]))]),this.bodyDirectives)},1032,[`name`,`appear`,`onAfterEnter`,`onAfterLeave`]))},1032,[`disabled`,`active`,`autoFocus`,`onEsc`]))])),[[D,this.displayDirective===`if`||this.displayed||this.show]]):null}}),{cubicBezierEaseIn:oe,cubicBezierEaseOut:se}=T;function ce({duration:e=`0.3s`,leaveDuration:t=`0.2s`,name:n=`slide-in-from-bottom`}={}){return[b(`&.${n}-transition-leave-active`,{transition:`transform ${t} ${oe}`}),b(`&.${n}-transition-enter-active`,{transition:`transform ${e} ${se}`}),b(`&.${n}-transition-enter-to`,{transform:`translateY(0)`}),b(`&.${n}-transition-enter-from`,{transform:`translateY(100%)`}),b(`&.${n}-transition-leave-from`,{transform:`translateY(0)`}),b(`&.${n}-transition-leave-to`,{transform:`translateY(100%)`})]}var{cubicBezierEaseIn:le,cubicBezierEaseOut:ue}=T;function de({duration:e=`0.3s`,leaveDuration:t=`0.2s`,name:n=`slide-in-from-left`}={}){return[b(`&.${n}-transition-leave-active`,{transition:`transform ${t} ${le}`}),b(`&.${n}-transition-enter-active`,{transition:`transform ${e} ${ue}`}),b(`&.${n}-transition-enter-to`,{transform:`translateX(0)`}),b(`&.${n}-transition-enter-from`,{transform:`translateX(-100%)`}),b(`&.${n}-transition-leave-from`,{transform:`translateX(0)`}),b(`&.${n}-transition-leave-to`,{transform:`translateX(-100%)`})]}var{cubicBezierEaseIn:fe,cubicBezierEaseOut:pe}=T;function $({duration:e=`0.3s`,leaveDuration:t=`0.2s`,name:n=`slide-in-from-right`}={}){return[b(`&.${n}-transition-leave-active`,{transition:`transform ${t} ${fe}`}),b(`&.${n}-transition-enter-active`,{transition:`transform ${e} ${pe}`}),b(`&.${n}-transition-enter-to`,{transform:`translateX(0)`}),b(`&.${n}-transition-enter-from`,{transform:`translateX(100%)`}),b(`&.${n}-transition-leave-from`,{transform:`translateX(0)`}),b(`&.${n}-transition-leave-to`,{transform:`translateX(100%)`})]}var{cubicBezierEaseIn:me,cubicBezierEaseOut:he}=T;function ge({duration:e=`0.3s`,leaveDuration:t=`0.2s`,name:n=`slide-in-from-top`}={}){return[b(`&.${n}-transition-leave-active`,{transition:`transform ${t} ${me}`}),b(`&.${n}-transition-enter-active`,{transition:`transform ${e} ${he}`}),b(`&.${n}-transition-enter-to`,{transform:`translateY(0)`}),b(`&.${n}-transition-enter-from`,{transform:`translateY(-100%)`}),b(`&.${n}-transition-leave-from`,{transform:`translateY(0)`}),b(`&.${n}-transition-leave-to`,{transform:`translateY(-100%)`})]}var _e=b([v(`drawer`,`
 word-break: break-word;
 line-height: var(--n-line-height);
 position: absolute;
 pointer-events: all;
 box-shadow: var(--n-box-shadow);
 transition:
 background-color .3s var(--n-bezier),
 color .3s var(--n-bezier);
 background-color: var(--n-color);
 color: var(--n-text-color);
 box-sizing: border-box;
 `,[$(),de(),ge(),ce(),j(`unselectable`,`
 user-select: none; 
 -webkit-user-select: none;
 `),j(`native-scrollbar`,[v(`drawer-content-wrapper`,`
 overflow: auto;
 height: 100%;
 `)]),N(`resize-trigger`,`
 position: absolute;
 background-color: #0000;
 transition: background-color .3s var(--n-bezier);
 `,[j(`hover`,`
 background-color: var(--n-resize-trigger-color-hover);
 `)]),v(`drawer-content-wrapper`,`
 box-sizing: border-box;
 `),v(`drawer-content`,`
 height: 100%;
 display: flex;
 flex-direction: column;
 `,[j(`native-scrollbar`,[v(`drawer-body-content-wrapper`,`
 height: 100%;
 overflow: auto;
 `)]),v(`drawer-body`,`
 flex: 1 0 0;
 overflow: hidden;
 `),v(`drawer-body-content-wrapper`,`
 box-sizing: border-box;
 padding: var(--n-body-padding);
 `),v(`drawer-header`,`
 font-weight: var(--n-title-font-weight);
 line-height: 1;
 font-size: var(--n-title-font-size);
 color: var(--n-title-text-color);
 padding: var(--n-header-padding);
 transition: border .3s var(--n-bezier);
 border-bottom: 1px solid var(--n-divider-color);
 border-bottom: var(--n-header-border-bottom);
 display: flex;
 justify-content: space-between;
 align-items: center;
 `,[N(`main`,`
 flex: 1;
 `),N(`close`,`
 margin-left: 6px;
 transition:
 background-color .3s var(--n-bezier),
 color .3s var(--n-bezier);
 `)]),v(`drawer-footer`,`
 display: flex;
 justify-content: flex-end;
 border-top: var(--n-footer-border-top);
 transition: border .3s var(--n-bezier);
 padding: var(--n-footer-padding);
 `)]),j(`right-placement`,`
 top: 0;
 bottom: 0;
 right: 0;
 border-top-left-radius: var(--n-border-radius);
 border-bottom-left-radius: var(--n-border-radius);
 `,[N(`resize-trigger`,`
 width: 3px;
 height: 100%;
 top: 0;
 left: 0;
 transform: translateX(-1.5px);
 cursor: ew-resize;
 `)]),j(`left-placement`,`
 top: 0;
 bottom: 0;
 left: 0;
 border-top-right-radius: var(--n-border-radius);
 border-bottom-right-radius: var(--n-border-radius);
 `,[N(`resize-trigger`,`
 width: 3px;
 height: 100%;
 top: 0;
 right: 0;
 transform: translateX(1.5px);
 cursor: ew-resize;
 `)]),j(`top-placement`,`
 top: 0;
 left: 0;
 right: 0;
 border-bottom-left-radius: var(--n-border-radius);
 border-bottom-right-radius: var(--n-border-radius);
 `,[N(`resize-trigger`,`
 width: 100%;
 height: 3px;
 bottom: 0;
 left: 0;
 transform: translateY(1.5px);
 cursor: ns-resize;
 `)]),j(`bottom-placement`,`
 left: 0;
 bottom: 0;
 right: 0;
 border-top-left-radius: var(--n-border-radius);
 border-top-right-radius: var(--n-border-radius);
 `,[N(`resize-trigger`,`
 width: 100%;
 height: 3px;
 top: 0;
 left: 0;
 transform: translateY(-1.5px);
 cursor: ns-resize;
 `)])]),b(`body`,[b(`>`,[v(`drawer-container`,`
 position: fixed;
 `)])]),v(`drawer-container`,`
 position: relative;
 position: absolute;
 left: 0;
 right: 0;
 top: 0;
 bottom: 0;
 pointer-events: none;
 `,[b(`> *`,`
 pointer-events: all;
 `)]),v(`drawer-mask`,`
 background-color: rgba(0, 0, 0, .3);
 position: absolute;
 left: 0;
 right: 0;
 top: 0;
 bottom: 0;
 `,[j(`invisible`,`
 background-color: rgba(0, 0, 0, 0)
 `),U({enterDuration:`0.2s`,leaveDuration:`0.2s`,enterCubicBezier:`var(--n-bezier-in)`,leaveCubicBezier:`var(--n-bezier-out)`})])]),ve=[`onClick`],ye={...y.props,show:Boolean,width:[Number,String],height:[Number,String],placement:{type:String,default:`right`},maskClosable:{type:Boolean,default:!0},showMask:{type:[Boolean,String],default:!0},to:[String,Object],displayDirective:{type:String,default:`if`},nativeScrollbar:{type:Boolean,default:!0},zIndex:Number,onMaskClick:Function,scrollbarProps:Object,contentClass:String,contentStyle:[Object,String],trapFocus:{type:Boolean,default:!0},onEsc:Function,autoFocus:{type:Boolean,default:!0},closeOnEsc:{type:Boolean,default:!0},blockScroll:{type:Boolean,default:!0},maxWidth:Number,maxHeight:Number,minWidth:Number,minHeight:Number,resizable:Boolean,defaultWidth:{type:[Number,String],default:251},defaultHeight:{type:[Number,String],default:251},onUpdateWidth:[Function,Array],onUpdateHeight:[Function,Array],"onUpdate:width":[Function,Array],"onUpdate:height":[Function,Array],"onUpdate:show":[Function,Array],onUpdateShow:[Function,Array],onAfterEnter:Function,onAfterLeave:Function,drawerStyle:[String,Object],drawerClass:String,target:null,onShow:Function,onHide:Function},be=p({name:`Drawer`,inheritAttrs:!1,props:ye,setup(e){let{mergedClsPrefixRef:r,namespaceRef:a,inlineThemeDisabled:o}=F(e),s=I(),c=y(`Drawer`,`-drawer`,_e,ne,e,r),l=i(e.defaultWidth),u=i(e.defaultHeight),d=q(n(e,`width`),l),f=q(n(e,`height`),u),p=t(()=>{let{placement:t}=e;return t===`top`||t===`bottom`?``:K(d.value)}),m=t(()=>{let{placement:t}=e;return t===`left`||t===`right`?``:K(f.value)}),g=t=>{let{onUpdateWidth:n,"onUpdate:width":r}=e;n&&x(n,t),r&&x(r,t),l.value=t},_=t=>{let{onUpdateHeight:n,"onUpdate:width":r}=e;n&&x(n,t),r&&x(r,t),u.value=t},v=t(()=>[{width:p.value,height:m.value},e.drawerStyle||``]);function b(t){let{onMaskClick:n,maskClosable:r}=e;r&&E(!1),n&&n(t)}function C(e){b(e)}let w=X();function T(t){e.onEsc?.(),e.show&&e.closeOnEsc&&W(t)&&(w.value||E(!1))}function E(t){let{onHide:n,onUpdateShow:r,"onUpdate:show":i}=e;r&&x(r,t),i&&x(i,t),n&&!t&&x(n,t)}h(R,{isMountedRef:s,mergedThemeRef:c,mergedClsPrefixRef:r,doUpdateShow:E,doUpdateHeight:_,doUpdateWidth:g});let D=t(()=>{let{common:{cubicBezierEaseInOut:e,cubicBezierEaseIn:t,cubicBezierEaseOut:n},self:{color:r,textColor:i,boxShadow:a,lineHeight:o,headerPadding:s,footerPadding:l,borderRadius:u,bodyPadding:d,titleFontSize:f,titleTextColor:p,titleFontWeight:m,headerBorderBottom:h,footerBorderTop:g,closeIconColor:_,closeIconColorHover:v,closeIconColorPressed:y,closeColorHover:b,closeColorPressed:x,closeIconSize:S,closeSize:C,closeBorderRadius:w,resizableTriggerColorHover:T}}=c.value;return{"--n-line-height":o,"--n-color":r,"--n-border-radius":u,"--n-text-color":i,"--n-box-shadow":a,"--n-bezier":e,"--n-bezier-out":n,"--n-bezier-in":t,"--n-header-padding":s,"--n-body-padding":d,"--n-footer-padding":l,"--n-title-text-color":p,"--n-title-font-size":f,"--n-title-font-weight":m,"--n-header-border-bottom":h,"--n-footer-border-top":g,"--n-close-icon-color":_,"--n-close-icon-color-hover":v,"--n-close-icon-color-pressed":y,"--n-close-size":C,"--n-close-color-hover":b,"--n-close-color-pressed":x,"--n-close-icon-size":S,"--n-close-border-radius":w,"--n-resize-trigger-color-hover":T}}),O=o?S(`drawer`,void 0,D,e):void 0;return{mergedClsPrefix:r,namespace:a,mergedBodyStyle:v,handleOutsideClick:C,handleMaskClick:b,handleEsc:T,mergedTheme:c,cssVars:o?void 0:D,themeClass:O?.themeClass,onRender:O?.onRender,isMounted:s}},render(){let{mergedClsPrefix:t}=this;return f(),_(H,{to:this.to,show:this.show},{default:()=>(this.onRender?.(),e((f(),s(`div`,{class:E([`${t}-drawer-container`,this.namespace,this.themeClass]),style:m(this.cssVars),role:`none`},[this.showMask?(f(),_(k,{key:0,name:`fade-in-transition`,appear:this.isMounted},{default:()=>this.show?(f(),s(`div`,{key:1,"aria-hidden":!0,class:E([`${t}-drawer-mask`,this.showMask===`transparent`&&`${t}-drawer-mask--invisible`]),onClick:this.handleMaskClick},null,10,ve)):null},1032,[`appear`])):A(()=>null),(f(),_(ae,u(this.$attrs,{class:[this.drawerClass,this.$attrs.class],style:[this.mergedBodyStyle,this.$attrs.style],blockScroll:this.blockScroll,contentStyle:this.contentStyle,contentClass:this.contentClass,placement:this.placement,scrollbarProps:this.scrollbarProps,show:this.show,displayDirective:this.displayDirective,nativeScrollbar:this.nativeScrollbar,onAfterEnter:this.onAfterEnter,onAfterLeave:this.onAfterLeave,trapFocus:this.trapFocus,autoFocus:this.autoFocus,resizable:this.resizable,maxHeight:this.maxHeight,minHeight:this.minHeight,maxWidth:this.maxWidth,minWidth:this.minWidth,showMask:this.showMask,onEsc:this.handleEsc,onClickoutside:this.handleOutsideClick}),M(this.$slots),1040,[`class`,`style`,`blockScroll`,`contentStyle`,`contentClass`,`placement`,`scrollbarProps`,`show`,`displayDirective`,`nativeScrollbar`,`onAfterEnter`,`onAfterLeave`,`trapFocus`,`autoFocus`,`resizable`,`maxHeight`,`minHeight`,`maxWidth`,`minWidth`,`showMask`,`onEsc`,`onClickoutside`]))],6)),[[G,{zIndex:this.zIndex,enabled:this.show}]]))},1032,[`to`,`show`])}}),xe=p({name:`DrawerContent`,props:{title:String,headerClass:String,headerStyle:[Object,String],footerClass:String,footerStyle:[Object,String],bodyClass:String,bodyStyle:[Object,String],bodyContentClass:String,bodyContentStyle:[Object,String],nativeScrollbar:{type:Boolean,default:!0},scrollbarProps:Object,closable:Boolean},slots:Object,setup(){let e=a(R,null);e||P(`drawer-content`,"`n-drawer-content` must be placed inside `n-drawer`.");let{doUpdateShow:t}=e;function n(){t(!1)}return{handleCloseClick:n,mergedTheme:e.mergedThemeRef,mergedClsPrefix:e.mergedClsPrefixRef}},render(){let{title:e,mergedClsPrefix:t,nativeScrollbar:n,mergedTheme:i,bodyClass:a,bodyStyle:c,bodyContentClass:l,bodyContentStyle:d,headerClass:p,headerStyle:h,footerClass:g,footerStyle:v,scrollbarProps:y,closable:b,$slots:x}=this;return f(),s(`div`,{role:`none`,class:E([`${t}-drawer-content`,n&&`${t}-drawer-content--native-scrollbar`])},[x.header||e||b?(f(),s(`div`,{key:0,class:E([`${t}-drawer-header`,p]),style:m(h),role:`none`},[o(`div`,{class:E(`${t}-drawer-header__main`),role:`heading`,"aria-level":`1`},[x.header===void 0?(f(),s(r,{key:1},[A(()=>e)],64)):(f(),s(r,{key:0},[A(()=>x.header())],64))],2),A(()=>b&&(f(),_(Z,{onClick:this.handleCloseClick,clsPrefix:t,class:E(`${t}-drawer-header__close`),absolute:!0},null,8,[`onClick`,`clsPrefix`,`class`])))],6)):A(()=>null),n?(f(),s(`div`,{key:2,class:E([`${t}-drawer-body`,a]),style:m(c),role:`none`},[o(`div`,{class:E([`${t}-drawer-body-content-wrapper`,l]),style:m(d),role:`none`},[A(()=>x.default?.())],6)],6)):(f(),_(z,u({key:3,themeOverrides:i.peerOverrides.Scrollbar,theme:i.peers.Scrollbar},y,{class:`${t}-drawer-body`,contentClass:[`${t}-drawer-body-content-wrapper`,l],contentStyle:d}),M(x),1040,[`themeOverrides`,`theme`,`class`,`contentClass`,`contentStyle`])),x.footer?(f(),s(`div`,{key:4,class:E([`${t}-drawer-footer`,g]),style:m(v),role:`none`},[A(()=>x.footer())],6)):A(()=>null)],2)}});export{be as n,xe as t};
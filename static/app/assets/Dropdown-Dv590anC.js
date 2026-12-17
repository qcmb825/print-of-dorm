import{L as e,Lt as t,M as n,Mt as r,Q as i,R as a,V as o,X as s,et as c,lt as l,q as u,ut as d,yt as f,z as p}from"./client-BEiZIFW6.js";import{$t as m,B as h,G as g,H as _,Qt as v,R as y,St as b,Tt as x,U as S,V as C,W as w,dt as T,ft as E,in as D,ln as O,mt as k,nn as A,rn as j,tn as M,yt as N}from"./motion-BBb5TEae.js";import{C as P,E as F,S as I,o as L,r as R}from"./event-C7kjqQ5b.js";import{a as z,i as B,o as ee,r as te,t as ne}from"./create-BmjDnC9p.js";import{c as V,i as re,n as ie,r as ae,t as oe}from"./Follower-jooDhOTs.js";import{t as se}from"./use-merged-state-Bsrs1iY3.js";import{t as ce}from"./use-keyboard-DgosYy6r.js";import{t as le}from"./ChevronRight-BRlzuOim.js";import{p as H,x as ue}from"./index-DnT-O5Cs.js";function U(e){return t=>{e.value=t?t.$el:null}}var de={padding:`4px 0`,optionIconSizeSmall:`14px`,optionIconSizeMedium:`16px`,optionIconSizeLarge:`16px`,optionIconSizeHuge:`18px`,optionSuffixWidthSmall:`14px`,optionSuffixWidthMedium:`14px`,optionSuffixWidthLarge:`16px`,optionSuffixWidthHuge:`16px`,optionIconSuffixWidthSmall:`32px`,optionIconSuffixWidthMedium:`32px`,optionIconSuffixWidthLarge:`36px`,optionIconSuffixWidthHuge:`36px`,optionPrefixWidthSmall:`14px`,optionPrefixWidthMedium:`14px`,optionPrefixWidthLarge:`16px`,optionPrefixWidthHuge:`16px`,optionIconPrefixWidthSmall:`36px`,optionIconPrefixWidthMedium:`36px`,optionIconPrefixWidthLarge:`40px`,optionIconPrefixWidthHuge:`40px`};function fe(e){let{primaryColor:t,textColor2:n,dividerColor:r,hoverColor:i,popoverColor:a,invertedColor:o,borderRadius:s,fontSizeSmall:c,fontSizeMedium:l,fontSizeLarge:u,fontSizeHuge:d,heightSmall:f,heightMedium:p,heightLarge:m,heightHuge:h,textColor3:_,opacityDisabled:v}=e;return{...de,optionHeightSmall:f,optionHeightMedium:p,optionHeightLarge:m,optionHeightHuge:h,borderRadius:s,fontSizeSmall:c,fontSizeMedium:l,fontSizeLarge:u,fontSizeHuge:d,optionTextColor:n,optionTextColorHover:n,optionTextColorActive:t,optionTextColorChildActive:t,color:a,dividerColor:r,suffixColor:n,prefixColor:n,optionColorHover:i,optionColorActive:g(t,{alpha:.1}),groupHeaderTextColor:_,optionTextColorInverted:`#BBB`,optionTextColorHoverInverted:`#FFF`,optionTextColorActiveInverted:`#FFF`,optionTextColorChildActiveInverted:`#FFF`,colorInverted:o,dividerColorInverted:`#BBB`,suffixColorInverted:`#BBB`,prefixColorInverted:`#BBB`,optionColorHoverInverted:t,optionColorActiveInverted:t,groupHeaderTextColorInverted:`#AAA`,optionOpacityDisabled:v}}var W=C({name:`Dropdown`,common:w,peers:{Popover:ee},self:fe});function pe(e){let{textColorBase:t,opacity1:n,opacity2:r,opacity3:i,opacity4:a,opacity5:o}=e;return{color:t,opacity1Depth:n,opacity2Depth:r,opacity3Depth:i,opacity4Depth:a,opacity5Depth:o}}var me={name:`Icon`,common:w,self:pe},he=m(`icon`,`
 height: 1em;
 width: 1em;
 line-height: 1em;
 text-align: center;
 display: inline-block;
 position: relative;
 fill: currentColor;
`,[A(`color-transition`,{transition:`color .3s var(--n-bezier)`}),A(`depth`,{color:`var(--n-color)`},[v(`svg`,{opacity:`var(--n-opacity)`,transition:`opacity .3s var(--n-bezier)`})]),v(`svg`,{height:`1em`,width:`1em`})]),ge={..._.props,depth:[String,Number],size:[Number,String],color:String,component:[Object,Function]},G=u({_n_icon__:!0,name:`Icon`,inheritAttrs:!1,props:ge,setup(t){let{mergedClsPrefixRef:n,inlineThemeDisabled:r}=N(t),i=_(`Icon`,`-icon`,he,me,t,n),a=e(()=>{let{depth:e}=t,{common:{cubicBezierEaseInOut:n},self:r}=i.value;if(e!==void 0){let{color:t,[`opacity${e}Depth`]:i}=r;return{"--n-bezier":n,"--n-color":t,"--n-opacity":i}}return{"--n-bezier":n,"--n-color":``,"--n-opacity":``}}),o=r?S(`icon`,e(()=>`${t.depth||`d`}`),a,t):void 0;return{mergedClsPrefix:n,mergedStyle:e(()=>{let{size:e,color:n}=t;return{fontSize:re(e),color:n}}),cssVars:r?void 0:a,themeClass:o?.themeClass,onRender:o?.onRender}},render(){let{$parent:e,depth:t,mergedClsPrefix:n,component:r,onRender:i,themeClass:a}=this;return e?.$options?._n_icon__&&x(`icon`,"don't wrap `n-icon` inside `n-icon`"),i?.(),s(`i`,c(this.$attrs,{role:`img`,class:[`${n}-icon`,a,{[`${n}-icon--depth`]:t,[`${n}-icon--color-transition`]:t!==void 0}],style:[this.cssVars,this.mergedStyle]}),r?s(r):this.$slots.default?.())}}),K=b(`n-dropdown-menu`),q=b(`n-dropdown`),J=b(`n-dropdown-option`),Y=u({name:`DropdownDivider`,props:{clsPrefix:{type:String,required:!0}},render(){return l(),o(`div`,{class:T(`${this.clsPrefix}-dropdown-divider`)},null,2)}});function X(e,t){return e.type===`submenu`||e.type===void 0&&e[t]!==void 0}function _e(e){return e.type===`group`}function Z(e){return e.type===`divider`}function ve(e){return e.type===`render`}function ye(e,t,n){if(!t)return e;let i=r(e.value),a=null;return f(e,e=>{a!==null&&window.clearTimeout(a),e===!0?n&&!n.value?i.value=!0:a=window.setTimeout(()=>{i.value=!0},t):i.value=!1}),i}var Q=u({name:`DropdownOption`,props:{clsPrefix:{type:String,required:!0},tmNode:{type:Object,required:!0},parentKey:{type:[String,Number],default:null},placement:{type:String,default:`right-start`},props:Object,scrollable:Boolean},setup(t){let n=i(q),{hoverKeyRef:a,keyboardKeyRef:o,lastToggledSubmenuKeyRef:s,pendingKeyPathRef:c,activeKeyPathRef:l,animatedRef:u,mergedShowRef:f,renderLabelRef:p,renderIconRef:m,labelFieldRef:g,childrenFieldRef:_,renderOptionRef:v,nodePropsRef:y,menuPropsRef:b}=n,x=i(J,null),S=i(K),C=i(I),w=e(()=>t.tmNode.rawNode),T=e(()=>{let{value:e}=_;return X(t.tmNode.rawNode,e)}),E=e(()=>{let{disabled:e}=t.tmNode;return e}),D=ye(e(()=>{if(!T.value)return!1;let{key:e,disabled:n}=t.tmNode;if(n)return!1;let{value:r}=a,{value:i}=o,{value:l}=s,{value:u}=c;return r===null?i===null?l!==null&&u.includes(e):u.includes(e)&&u[u.length-1]!==e:u.includes(e)}),300,e(()=>o.value===null&&!u.value)),O=e(()=>!!x?.enteringSubmenuRef.value),k=r(!1);d(J,{enteringSubmenuRef:k});function A(){k.value=!0}function j(){k.value=!1}function M(){let{parentKey:e,tmNode:n}=t;n.disabled||f.value&&(s.value=e,o.value=null,a.value=n.key)}function N(){let{tmNode:e}=t;e.disabled||f.value&&a.value!==e.key&&M()}function P(e){if(t.tmNode.disabled||!f.value)return;let{relatedTarget:n}=e;n&&!V({target:n},`dropdownOption`)&&!V({target:n},`scrollbarRail`)&&(a.value=null)}function F(){let{value:e}=T,{tmNode:r}=t;f.value&&!e&&!r.disabled&&(n.doSelect(r.key,r.rawNode),n.doUpdateShow(!1))}return{labelField:g,renderLabel:p,renderIcon:m,siblingHasIcon:S.showIconRef,siblingHasSubmenu:S.hasSubmenuRef,menuProps:b,popoverBody:C,animated:u,mergedShowSubmenu:e(()=>D.value&&!O.value),rawNode:w,hasSubmenu:T,pending:h(()=>{let{value:e}=c,{key:n}=t.tmNode;return e.includes(n)}),childActive:h(()=>{let{value:e}=l,{key:n}=t.tmNode,r=e.findIndex(e=>n===e);return r!==-1&&r<e.length-1}),active:h(()=>{let{value:e}=l,{key:n}=t.tmNode,r=e.findIndex(e=>n===e);return r!==-1&&r===e.length-1}),mergedDisabled:E,renderOption:v,nodeProps:y,handleClick:F,handleMouseMove:N,handleMouseEnter:M,handleMouseLeave:P,handleSubmenuBeforeEnter:A,handleSubmenuAfterEnter:j}},render(){let{animated:e,rawNode:t,mergedShowSubmenu:r,clsPrefix:i,siblingHasIcon:a,siblingHasSubmenu:u,renderLabel:d,renderIcon:f,renderOption:m,nodeProps:h,props:g,scrollable:_}=this,v=null;if(r){let e=this.menuProps?.(t,t.children);v=(t=>(l(),p($,c({key:1},e,{clsPrefix:i,scrollable:this.scrollable,tmNodes:this.tmNode.children,parentKey:this.tmNode.key}),null,16,[`clsPrefix`,`scrollable`,`tmNodes`,`parentKey`])))(v)}let y={class:[`${i}-dropdown-option-body`,this.pending&&`${i}-dropdown-option-body--pending`,this.active&&`${i}-dropdown-option-body--active`,this.childActive&&`${i}-dropdown-option-body--child-active`,this.mergedDisabled&&`${i}-dropdown-option-body--disabled`],onMousemove:this.handleMouseMove,onMouseenter:this.handleMouseEnter,onMouseleave:this.handleMouseLeave,onClick:this.handleClick},b=h?.(t),x=(l(),o(`div`,c({class:[`${i}-dropdown-option`,b?.class],"data-dropdown-option":!0},b),[k(()=>s(`div`,c(y,g),[(l(),o(`div`,{class:T([`${i}-dropdown-option-body__prefix`,a&&`${i}-dropdown-option-body__prefix--show-icon`])},[k(()=>[f?f(t):H(t.icon)])],2)),(l(),o(`div`,{"data-dropdown-option":!0,class:T(`${i}-dropdown-option-body__label`)},[d?(l(),o(n,{key:0},[k(()=>d(t))],64)):(l(),o(n,{key:1},[k(()=>H(t[this.labelField]??t.title))],64))],2)),(l(),o(`div`,{"data-dropdown-option":!0,class:T([`${i}-dropdown-option-body__suffix`,u&&`${i}-dropdown-option-body__suffix--has-submenu`])},[this.hasSubmenu?(l(),p(G,{key:0},{_:1,default:E(()=>(l(),p(le)))})):k(()=>null)],2))])),this.hasSubmenu?(l(),p(ae,{key:0},{default:()=>[(l(),p(ie,null,{default:()=>(l(),o(`div`,{class:T(`${i}-dropdown-offset-container`)},[(l(),p(oe,{show:this.mergedShowSubmenu,placement:this.placement,to:_&&this.popoverBody||void 0,teleportDisabled:!_},{default:()=>(l(),o(`div`,{class:T(`${i}-dropdown-menu-wrapper`)},[e?(l(),p(O,{key:0,onBeforeEnter:this.handleSubmenuBeforeEnter,onAfterEnter:this.handleSubmenuAfterEnter,name:`fade-in-scale-up-transition`,appear:!0},{default:()=>v},1032,[`onBeforeEnter`,`onAfterEnter`])):(l(),o(n,{key:1},[k(()=>v)],64))],2))},1032,[`show`,`placement`,`to`,`teleportDisabled`]))],2))},1024))]},1024)):k(()=>null)],16));return m?m({node:x,option:t}):x}}),be=u({name:`DropdownGroupHeader`,props:{clsPrefix:{type:String,required:!0},tmNode:{type:Object,required:!0}},setup(){let{showIconRef:e,hasSubmenuRef:t}=i(K),{renderLabelRef:n,labelFieldRef:r,nodePropsRef:a,renderOptionRef:o}=i(q);return{labelField:r,showIcon:e,hasSubmenu:t,renderLabel:n,nodeProps:a,renderOption:o}},render(){let{clsPrefix:e,hasSubmenu:t,showIcon:r,nodeProps:i,renderLabel:s,renderOption:u}=this,{rawNode:d}=this.tmNode,f=(l(),o(`div`,c({class:`${e}-dropdown-option`},i?.(d)),[a(`div`,{class:T(`${e}-dropdown-option-body ${e}-dropdown-option-body--group`)},[a(`div`,{"data-dropdown-option":!0,class:T([`${e}-dropdown-option-body__prefix`,r&&`${e}-dropdown-option-body__prefix--show-icon`])},[k(()=>H(d.icon))],2),a(`div`,{class:T(`${e}-dropdown-option-body__label`),"data-dropdown-option":!0},[s?(l(),o(n,{key:0},[k(()=>s(d))],64)):(l(),o(n,{key:1},[k(()=>H(d.title??d[this.labelField]))],64))],2),a(`div`,{class:T([`${e}-dropdown-option-body__suffix`,t&&`${e}-dropdown-option-body__suffix--has-submenu`]),"data-dropdown-option":!0},null,2)],2)],16));return u?u({node:f,option:d}):f}}),xe=u({name:`NDropdownGroup`,props:{clsPrefix:{type:String,required:!0},tmNode:{type:Object,required:!0},parentKey:{type:[String,Number],default:null}},render(){let{tmNode:e,parentKey:t,clsPrefix:r}=this,{children:i}=e;return l(),o(n,null,[(l(),p(be,{clsPrefix:r,tmNode:e,key:e.key},null,8,[`clsPrefix`,`tmNode`])),k(()=>i?.map(e=>{let{rawNode:n}=e;return n.show===!1?null:Z(n)?s(Y,{clsPrefix:r,key:e.key}):e.isGroup?(x(`dropdown`,"`group` node is not allowed to be put in `group` node."),null):(l(),p(Q,{clsPrefix:r,tmNode:e,parentKey:t,key:e.key},null,8,[`clsPrefix`,`tmNode`,`parentKey`]))}))],64)}}),Se=u({name:`DropdownRenderOption`,props:{tmNode:{type:Object,required:!0}},render(){let{rawNode:{render:e,props:t}}=this.tmNode;return s(`div`,t,[e?.()])}}),$=u({name:`DropdownMenu`,props:{scrollable:Boolean,showArrow:Boolean,arrowStyle:[String,Object],clsPrefix:{type:String,required:!0},tmNodes:{type:Array,default:()=>[]},parentKey:{type:[String,Number],default:null}},setup(t){let{renderIconRef:n,childrenFieldRef:a}=i(q);d(K,{showIconRef:e(()=>{let e=n.value;return t.tmNodes.some(t=>{if(t.isGroup)return t.children?.some(({rawNode:t})=>e?e(t):t.icon);let{rawNode:n}=t;return e?e(n):n.icon})}),hasSubmenuRef:e(()=>{let{value:e}=a;return t.tmNodes.some(t=>{if(t.isGroup)return t.children?.some(({rawNode:t})=>X(t,e));let{rawNode:n}=t;return X(n,e)})})});let o=r(null);return d(P,null),d(F,null),d(I,o),{bodyRef:o}},render(){let{parentKey:e,clsPrefix:t,scrollable:r}=this,i=this.tmNodes.map(n=>{let{rawNode:i}=n;return i.show===!1?null:ve(i)?(l(),p(Se,{tmNode:n,key:n.key},null,8,[`tmNode`])):Z(i)?(l(),p(Y,{clsPrefix:t,key:n.key},null,8,[`clsPrefix`])):_e(i)?(l(),p(xe,{clsPrefix:t,tmNode:n,parentKey:e,key:n.key},null,8,[`clsPrefix`,`tmNode`,`parentKey`])):(l(),p(Q,{clsPrefix:t,tmNode:n,parentKey:e,key:n.key,props:i.props,scrollable:r},null,8,[`clsPrefix`,`tmNode`,`parentKey`,`props`,`scrollable`]))});return l(),o(`div`,{class:T([`${t}-dropdown-menu`,r&&`${t}-dropdown-menu--scrollable`]),ref:`bodyRef`},[r?(l(),p(L,{key:0,contentClass:`${t}-dropdown-menu__content`},{default:()=>i},1032,[`contentClass`])):(l(),o(n,{key:1},[k(()=>i)],64)),this.showArrow?(l(),o(n,{key:2},[k(()=>z({clsPrefix:t,arrowStyle:this.arrowStyle,arrowClass:void 0,arrowWrapperClass:void 0,arrowWrapperStyle:void 0}))],64)):k(()=>null)],2)}}),Ce=m(`dropdown-menu`,`
 transform-origin: var(--v-transform-origin);
 background-color: var(--n-color);
 border-radius: var(--n-border-radius);
 box-shadow: var(--n-box-shadow);
 position: relative;
 transition:
 background-color .3s var(--n-bezier),
 box-shadow .3s var(--n-bezier);
`,[R(),m(`dropdown-option`,`
 position: relative;
 `,[v(`a`,`
 text-decoration: none;
 color: inherit;
 outline: none;
 `,[v(`&::before`,`
 content: "";
 position: absolute;
 left: 0;
 right: 0;
 top: 0;
 bottom: 0;
 `)]),m(`dropdown-option-body`,`
 display: flex;
 cursor: pointer;
 position: relative;
 height: var(--n-option-height);
 line-height: var(--n-option-height);
 font-size: var(--n-font-size);
 color: var(--n-option-text-color);
 transition: color .3s var(--n-bezier);
 `,[v(`&::before`,`
 content: "";
 position: absolute;
 top: 0;
 bottom: 0;
 left: 4px;
 right: 4px;
 transition: background-color .3s var(--n-bezier);
 border-radius: var(--n-border-radius);
 `),j(`disabled`,[A(`pending`,`
 color: var(--n-option-text-color-hover);
 `,[M(`prefix, suffix`,`
 color: var(--n-option-text-color-hover);
 `),v(`&::before`,`background-color: var(--n-option-color-hover);`)]),A(`active`,`
 color: var(--n-option-text-color-active);
 `,[M(`prefix, suffix`,`
 color: var(--n-option-text-color-active);
 `),v(`&::before`,`background-color: var(--n-option-color-active);`)]),A(`child-active`,`
 color: var(--n-option-text-color-child-active);
 `,[M(`prefix, suffix`,`
 color: var(--n-option-text-color-child-active);
 `)])]),A(`disabled`,`
 cursor: not-allowed;
 opacity: var(--n-option-opacity-disabled);
 `),A(`group`,`
 font-size: calc(var(--n-font-size) - 1px);
 color: var(--n-group-header-text-color);
 `,[M(`prefix`,`
 width: calc(var(--n-option-prefix-width) / 2);
 `,[A(`show-icon`,`
 width: calc(var(--n-option-icon-prefix-width) / 2);
 `)])]),M(`prefix`,`
 width: var(--n-option-prefix-width);
 display: flex;
 justify-content: center;
 align-items: center;
 color: var(--n-prefix-color);
 transition: color .3s var(--n-bezier);
 z-index: 1;
 `,[A(`show-icon`,`
 width: var(--n-option-icon-prefix-width);
 `),m(`icon`,`
 font-size: var(--n-option-icon-size);
 `)]),M(`label`,`
 white-space: nowrap;
 flex: 1;
 z-index: 1;
 `),M(`suffix`,`
 box-sizing: border-box;
 flex-grow: 0;
 flex-shrink: 0;
 display: flex;
 justify-content: flex-end;
 align-items: center;
 min-width: var(--n-option-suffix-width);
 padding: 0 8px;
 transition: color .3s var(--n-bezier);
 color: var(--n-suffix-color);
 z-index: 1;
 `,[A(`has-submenu`,`
 width: var(--n-option-icon-suffix-width);
 `),m(`icon`,`
 font-size: var(--n-option-icon-size);
 `)]),m(`dropdown-menu`,`pointer-events: all;`)]),m(`dropdown-offset-container`,`
 pointer-events: none;
 position: absolute;
 left: 0;
 right: 0;
 top: -4px;
 bottom: -4px;
 `)]),m(`dropdown-divider`,`
 transition: background-color .3s var(--n-bezier);
 background-color: var(--n-divider-color);
 height: 1px;
 margin: 4px 0;
 `),m(`dropdown-menu-wrapper`,`
 transform-origin: var(--v-transform-origin);
 width: fit-content;
 `),v(`>`,[m(`scrollbar`,`
 height: inherit;
 max-height: inherit;
 `)]),j(`scrollable`,`
 padding: var(--n-padding);
 `),A(`scrollable`,[M(`content`,`
 padding: var(--n-padding);
 `)])]),we={animated:{type:Boolean,default:!0},keyboard:{type:Boolean,default:!0},size:String,inverted:Boolean,placement:{type:String,default:`bottom`},onSelect:[Function,Array],options:{type:Array,default:()=>[]},menuProps:Function,showArrow:Boolean,renderLabel:Function,renderIcon:Function,renderOption:Function,nodeProps:Function,labelField:{type:String,default:`label`},keyField:{type:String,default:`key`},childrenField:{type:String,default:`children`},value:[String,Number]},Te=Object.keys(B),Ee={...B,...we,..._.props},De=u({name:`Dropdown`,inheritAttrs:!1,props:Ee,setup(n){let i=r(!1),a=se(t(n,`show`),i),o=e(()=>{let{keyField:e,childrenField:t}=n;return ne(n.options,{getKey(t){return t[e]},getDisabled(e){return e.disabled===!0},getIgnored(e){return e.type===`divider`||e.type===`render`},getChildren(e){return e[t]}})}),s=e(()=>o.value.treeNodes),c=r(null),l=r(null),u=r(null),p=e(()=>c.value??l.value??u.value??null),m=e(()=>o.value.getPath(p.value).keyPath),g=e(()=>o.value.getPath(n.value).keyPath),v=h(()=>n.keyboard&&a.value);ce({keydown:{ArrowUp:{prevent:!0,handler:P},ArrowRight:{prevent:!0,handler:M},ArrowDown:{prevent:!0,handler:F},ArrowLeft:{prevent:!0,handler:j},Enter:{prevent:!0,handler:I},Escape:A}},v);let{mergedClsPrefixRef:b,inlineThemeDisabled:x,mergedComponentPropsRef:C}=N(n),w=e(()=>n.size||C?.value?.Dropdown?.size||`medium`),T=_(`Dropdown`,`-dropdown`,Ce,W,n,b);d(q,{labelFieldRef:t(n,`labelField`),childrenFieldRef:t(n,`childrenField`),renderLabelRef:t(n,`renderLabel`),renderIconRef:t(n,`renderIcon`),hoverKeyRef:c,keyboardKeyRef:l,lastToggledSubmenuKeyRef:u,pendingKeyPathRef:m,activeKeyPathRef:g,animatedRef:t(n,`animated`),mergedShowRef:a,nodePropsRef:t(n,`nodeProps`),renderOptionRef:t(n,`renderOption`),menuPropsRef:t(n,`menuProps`),doSelect:E,doUpdateShow:O}),f(a,e=>{!n.animated&&!e&&k()});function E(e,t){let{onSelect:r}=n;r&&y(r,e,t)}function O(e){let{"onUpdate:show":t,onUpdateShow:r}=n;t&&y(t,e),r&&y(r,e),i.value=e}function k(){c.value=null,l.value=null,u.value=null}function A(){O(!1)}function j(){R(`left`)}function M(){R(`right`)}function P(){R(`up`)}function F(){R(`down`)}function I(){let e=L();e?.isLeaf&&a.value&&(E(e.key,e.rawNode),O(!1))}function L(){let{value:e}=o,{value:t}=p;return!e||t===null?null:e.getNode(t)??null}function R(e){let{value:t}=p,{value:{getFirstAvailableNode:n}}=o,r=null;if(t===null){let e=n();e!==null&&(r=e.key)}else{let t=L();if(t){let n;switch(e){case`down`:n=t.getNext();break;case`up`:n=t.getPrev();break;case`right`:n=t.getChild();break;case`left`:n=t.getParent()}n&&(r=n.key)}}r!==null&&(c.value=null,l.value=r)}let z=e(()=>{let{inverted:e}=n,t=w.value,{common:{cubicBezierEaseInOut:r},self:i}=T.value,{padding:a,dividerColor:o,borderRadius:s,optionOpacityDisabled:c,[D(`optionIconSuffixWidth`,t)]:l,[D(`optionSuffixWidth`,t)]:u,[D(`optionIconPrefixWidth`,t)]:d,[D(`optionPrefixWidth`,t)]:f,[D(`fontSize`,t)]:p,[D(`optionHeight`,t)]:m,[D(`optionIconSize`,t)]:h}=i,g={"--n-bezier":r,"--n-font-size":p,"--n-padding":a,"--n-border-radius":s,"--n-option-height":m,"--n-option-prefix-width":f,"--n-option-icon-prefix-width":d,"--n-option-suffix-width":u,"--n-option-icon-suffix-width":l,"--n-option-icon-size":h,"--n-divider-color":o,"--n-option-opacity-disabled":c};return e?(g[`--n-color`]=i.colorInverted,g[`--n-option-color-hover`]=i.optionColorHoverInverted,g[`--n-option-color-active`]=i.optionColorActiveInverted,g[`--n-option-text-color`]=i.optionTextColorInverted,g[`--n-option-text-color-hover`]=i.optionTextColorHoverInverted,g[`--n-option-text-color-active`]=i.optionTextColorActiveInverted,g[`--n-option-text-color-child-active`]=i.optionTextColorChildActiveInverted,g[`--n-prefix-color`]=i.prefixColorInverted,g[`--n-suffix-color`]=i.suffixColorInverted,g[`--n-group-header-text-color`]=i.groupHeaderTextColorInverted):(g[`--n-color`]=i.color,g[`--n-option-color-hover`]=i.optionColorHover,g[`--n-option-color-active`]=i.optionColorActive,g[`--n-option-text-color`]=i.optionTextColor,g[`--n-option-text-color-hover`]=i.optionTextColorHover,g[`--n-option-text-color-active`]=i.optionTextColorActive,g[`--n-option-text-color-child-active`]=i.optionTextColorChildActive,g[`--n-prefix-color`]=i.prefixColor,g[`--n-suffix-color`]=i.suffixColor,g[`--n-group-header-text-color`]=i.groupHeaderTextColor),g}),B=x?S(`dropdown`,e(()=>`${w.value[0]}${n.inverted?`i`:``}`),z,n):void 0;return{mergedClsPrefix:b,mergedTheme:T,mergedSize:w,tmNodes:s,mergedShow:a,handleAfterLeave:()=>{n.animated&&k()},doUpdateShow:O,cssVars:x?void 0:z,themeClass:B?.themeClass,onRender:B?.onRender}},render(){let e=(e,t,n,r,i)=>{let{mergedClsPrefix:a,menuProps:o}=this;this.onRender?.();let l=o?.(void 0,this.tmNodes.map(e=>e.rawNode))||{},u={ref:U(t),class:[e,`${a}-dropdown`,`${a}-dropdown--${this.mergedSize}-size`,this.themeClass],clsPrefix:a,tmNodes:this.tmNodes,style:[...n,this.cssVars],showArrow:this.showArrow,arrowStyle:this.arrowStyle,scrollable:this.scrollable,onMouseenter:r,onMouseleave:i};return s($,c(this.$attrs,u,l))},{mergedTheme:t}=this,n={show:this.mergedShow,theme:t.peers.Popover,themeOverrides:t.peerOverrides.Popover,internalOnAfterLeave:this.handleAfterLeave,internalRenderBody:e,onUpdateShow:this.doUpdateShow,"onUpdate:show":void 0};return l(),p(te,ue(this.$props,Te,n),{_:1,trigger:E(()=>this.$slots.default?.())},16)}});export{W as n,U as r,De as t};
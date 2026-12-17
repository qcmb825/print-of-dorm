import{L as e,Lt as t,Mt as n,R as r,V as i,et as a,lt as o,q as s,tn as c,z as l}from"./client-BEiZIFW6.js";import{$t as u,C as d,E as f,G as p,H as m,I as h,N as g,O as _,Qt as v,R as y,T as b,U as x,W as S,dt as C,in as w,mt as T,nn as E,rn as D,tn as O,yt as k}from"./motion-BBb5TEae.js";import{a as A,r as j}from"./misc-ILuaUA1n.js";import{t as M}from"./use-merged-state-Bsrs1iY3.js";var N={buttonHeightSmall:`14px`,buttonHeightMedium:`18px`,buttonHeightLarge:`22px`,buttonWidthSmall:`14px`,buttonWidthMedium:`18px`,buttonWidthLarge:`22px`,buttonWidthPressedSmall:`20px`,buttonWidthPressedMedium:`24px`,buttonWidthPressedLarge:`28px`,railHeightSmall:`18px`,railHeightMedium:`22px`,railHeightLarge:`26px`,railWidthSmall:`32px`,railWidthMedium:`40px`,railWidthLarge:`48px`};function P(e){let{primaryColor:t,opacityDisabled:n,borderRadius:r,textColor3:i}=e;return{...N,iconColor:i,textColor:`white`,loadingColor:t,opacityDisabled:n,railColor:`rgba(0, 0, 0, .14)`,railColorActive:t,buttonBoxShadow:`0 1px 4px 0 rgba(0, 0, 0, 0.3), inset 0 0 1px 0 rgba(0, 0, 0, 0.05)`,buttonColor:`#FFF`,railBorderRadiusSmall:r,railBorderRadiusMedium:r,railBorderRadiusLarge:r,buttonBorderRadiusSmall:r,buttonBorderRadiusMedium:r,buttonBorderRadiusLarge:r,boxShadowFocus:`0 0 0 2px ${p(t,{alpha:.2})}`}}var F={name:`Switch`,common:S,self:P},I=u(`switch`,`
 height: var(--n-height);
 min-width: var(--n-width);
 vertical-align: middle;
 user-select: none;
 -webkit-user-select: none;
 display: inline-flex;
 outline: none;
 justify-content: center;
 align-items: center;
`,[O(`children-placeholder`,`
 height: var(--n-rail-height);
 display: flex;
 flex-direction: column;
 overflow: hidden;
 pointer-events: none;
 visibility: hidden;
 `),O(`rail-placeholder`,`
 display: flex;
 flex-wrap: none;
 `),O(`button-placeholder`,`
 width: calc(1.75 * var(--n-rail-height));
 height: var(--n-rail-height);
 `),u(`base-loading`,`
 position: absolute;
 top: 50%;
 left: 50%;
 transform: translateX(-50%) translateY(-50%);
 font-size: calc(var(--n-button-width) - 4px);
 color: var(--n-loading-color);
 transition: color .3s var(--n-bezier);
 `,[b({left:`50%`,top:`50%`,originalTransform:`translateX(-50%) translateY(-50%)`})]),O(`checked, unchecked`,`
 transition: color .3s var(--n-bezier);
 color: var(--n-text-color);
 box-sizing: border-box;
 position: absolute;
 white-space: nowrap;
 top: 0;
 bottom: 0;
 display: flex;
 align-items: center;
 line-height: 1;
 `),O(`checked`,`
 right: 0;
 padding-right: calc(1.25 * var(--n-rail-height) - var(--n-offset));
 `),O(`unchecked`,`
 left: 0;
 justify-content: flex-end;
 padding-left: calc(1.25 * var(--n-rail-height) - var(--n-offset));
 `),v(`&:focus`,[O(`rail`,`
 box-shadow: var(--n-box-shadow-focus);
 `)]),E(`round`,[O(`rail`,`border-radius: calc(var(--n-rail-height) / 2);`,[O(`button`,`border-radius: calc(var(--n-button-height) / 2);`)])]),D(`disabled`,[D(`icon`,[E(`rubber-band`,[E(`pressed`,[O(`rail`,[O(`button`,`max-width: var(--n-button-width-pressed);`)])]),O(`rail`,[v(`&:active`,[O(`button`,`max-width: var(--n-button-width-pressed);`)])]),E(`active`,[E(`pressed`,[O(`rail`,[O(`button`,`left: calc(100% - var(--n-offset) - var(--n-button-width-pressed));`)])]),O(`rail`,[v(`&:active`,[O(`button`,`left: calc(100% - var(--n-offset) - var(--n-button-width-pressed));`)])])])])])]),E(`active`,[O(`rail`,[O(`button`,`left: calc(100% - var(--n-button-width) - var(--n-offset))`)])]),O(`rail`,`
 overflow: hidden;
 height: var(--n-rail-height);
 min-width: var(--n-rail-width);
 border-radius: var(--n-rail-border-radius);
 cursor: pointer;
 position: relative;
 transition:
 opacity .3s var(--n-bezier),
 background .3s var(--n-bezier),
 box-shadow .3s var(--n-bezier);
 background-color: var(--n-rail-color);
 `,[O(`button-icon`,`
 color: var(--n-icon-color);
 transition: color .3s var(--n-bezier);
 font-size: calc(var(--n-button-height) - 4px);
 position: absolute;
 left: 0;
 right: 0;
 top: 0;
 bottom: 0;
 display: flex;
 justify-content: center;
 align-items: center;
 line-height: 1;
 `,[b()]),O(`button`,`
 align-items: center; 
 top: var(--n-offset);
 left: var(--n-offset);
 height: var(--n-button-height);
 width: var(--n-button-width-pressed);
 max-width: var(--n-button-width);
 border-radius: var(--n-button-border-radius);
 background-color: var(--n-button-color);
 box-shadow: var(--n-button-box-shadow);
 box-sizing: border-box;
 cursor: inherit;
 content: "";
 position: absolute;
 transition:
 background-color .3s var(--n-bezier),
 left .3s var(--n-bezier),
 opacity .3s var(--n-bezier),
 max-width .3s var(--n-bezier),
 box-shadow .3s var(--n-bezier);
 `)]),E(`active`,[O(`rail`,`background-color: var(--n-rail-color-active);`)]),E(`loading`,[O(`rail`,`
 cursor: wait;
 `)]),E(`disabled`,[O(`rail`,`
 cursor: not-allowed;
 opacity: .5;
 `)])]),L=[`aria-checked`,`tabindex`,`onClick`,`onFocus`,`onBlur`,`onKeyup`,`onKeydown`],R={...m.props,size:String,value:{type:[String,Number,Boolean],default:void 0},loading:Boolean,defaultValue:{type:[String,Number,Boolean],default:!1},disabled:{type:Boolean,default:void 0},round:{type:Boolean,default:!0},"onUpdate:value":[Function,Array],onUpdateValue:[Function,Array],checkedValue:{type:[String,Number,Boolean],default:!0},uncheckedValue:{type:[String,Number,Boolean],default:!1},railStyle:Function,rubberBand:{type:Boolean,default:!0},spinProps:Object,onChange:[Function,Array]},z,B=s({name:`Switch`,props:R,slots:Object,setup(r){z===void 0&&(z=typeof CSS<`u`?CSS.supports!==void 0&&CSS.supports(`width`,`max(1px)`):!0);let{mergedClsPrefixRef:i,inlineThemeDisabled:a,mergedComponentPropsRef:o}=k(r),s=m(`Switch`,`-switch`,I,F,r,i),c=_(r,{mergedSize(e){return r.size===void 0?e?e.mergedSize.value:o?.value?.Switch?.size||`medium`:r.size}}),{mergedSizeRef:l,mergedDisabledRef:u}=c,d=n(r.defaultValue),f=t(r,`value`),p=M(f,d),h=e(()=>p.value===r.checkedValue),g=n(!1),v=n(!1),b=e(()=>{let{railStyle:e}=r;if(e)return e({focused:v.value,checked:h.value})});function S(e){let{"onUpdate:value":t,onChange:n,onUpdateValue:i}=r,{nTriggerFormInput:a,nTriggerFormChange:o}=c;t&&y(t,e),i&&y(i,e),n&&y(n,e),d.value=e,a(),o()}function C(){let{nTriggerFormFocus:e}=c;e()}function T(){let{nTriggerFormBlur:e}=c;e()}function E(){r.loading||u.value||(p.value===r.checkedValue?S(r.uncheckedValue):S(r.checkedValue))}function D(){v.value=!0,C()}function O(){v.value=!1,T(),g.value=!1}function N(e){r.loading||u.value||e.key===` `&&(p.value===r.checkedValue?S(r.uncheckedValue):S(r.checkedValue),g.value=!1)}function P(e){r.loading||u.value||e.key===` `&&(e.preventDefault(),g.value=!0)}let L=e(()=>{let{value:e}=l,{self:{opacityDisabled:t,railColor:n,railColorActive:r,buttonBoxShadow:i,buttonColor:a,boxShadowFocus:o,loadingColor:c,textColor:u,iconColor:d,[w(`buttonHeight`,e)]:f,[w(`buttonWidth`,e)]:p,[w(`buttonWidthPressed`,e)]:m,[w(`railHeight`,e)]:h,[w(`railWidth`,e)]:g,[w(`railBorderRadius`,e)]:_,[w(`buttonBorderRadius`,e)]:v},common:{cubicBezierEaseInOut:y}}=s.value,b,x,S;return z?(b=`calc((${h} - ${f}) / 2)`,x=`max(${h}, ${f})`,S=`max(${g}, calc(${g} + ${f} - ${h}))`):(b=A((j(h)-j(f))/2),x=A(Math.max(j(h),j(f))),S=j(h)>j(f)?g:A(j(g)+j(f)-j(h))),{"--n-bezier":y,"--n-button-border-radius":v,"--n-button-box-shadow":i,"--n-button-color":a,"--n-button-width":p,"--n-button-width-pressed":m,"--n-button-height":f,"--n-height":x,"--n-offset":b,"--n-opacity-disabled":t,"--n-rail-border-radius":_,"--n-rail-color":n,"--n-rail-color-active":r,"--n-rail-height":h,"--n-rail-width":g,"--n-width":S,"--n-box-shadow-focus":o,"--n-loading-color":c,"--n-text-color":u,"--n-icon-color":d}}),R=a?x(`switch`,e(()=>l.value[0]),L,r):void 0;return{handleClick:E,handleBlur:O,handleFocus:D,handleKeyup:N,handleKeydown:P,mergedRailStyle:b,pressed:g,mergedClsPrefix:i,mergedValue:p,checked:h,mergedDisabled:u,cssVars:a?void 0:L,themeClass:R?.themeClass,onRender:R?.onRender}},render(){let{mergedClsPrefix:e,mergedDisabled:t,checked:n,mergedRailStyle:s,onRender:u,$slots:p}=this;u?.();let{checked:m,unchecked:_,icon:v,"checked-icon":y,"unchecked-icon":b}=p,x=!(g(v)&&g(y)&&g(b));return o(),i(`div`,{role:`switch`,"aria-checked":n,class:C([`${e}-switch`,this.themeClass,x&&`${e}-switch--icon`,n&&`${e}-switch--active`,t&&`${e}-switch--disabled`,this.round&&`${e}-switch--round`,this.loading&&`${e}-switch--loading`,this.pressed&&`${e}-switch--pressed`,this.rubberBand&&`${e}-switch--rubber-band`]),tabindex:this.mergedDisabled?void 0:0,style:c(this.cssVars),onClick:this.handleClick,onFocus:this.handleFocus,onBlur:this.handleBlur,onKeyup:this.handleKeyup,onKeydown:this.handleKeydown},[r(`div`,{class:C(`${e}-switch__rail`),"aria-hidden":`true`,style:c(s)},[T(()=>h(m,t=>h(_,n=>t||n?(o(),i(`div`,{key:4,"aria-hidden":!0,class:C(`${e}-switch__children-placeholder`)},[r(`div`,{class:C(`${e}-switch__rail-placeholder`)},[r(`div`,{class:C(`${e}-switch__button-placeholder`)},null,2),T(()=>t)],2),r(`div`,{class:C(`${e}-switch__rail-placeholder`)},[r(`div`,{class:C(`${e}-switch__button-placeholder`)},null,2),T(()=>n)],2)],2)):null))),r(`div`,{class:C(`${e}-switch__button`)},[T(()=>h(v,t=>h(y,n=>h(b,r=>(o(),l(f,null,{default:()=>this.loading?(o(),l(d,a({key:`loading`,clsPrefix:e,strokeWidth:20},this.spinProps),null,16,[`clsPrefix`])):this.checked&&(n||t)?(o(),i(`div`,{class:C(`${e}-switch__button-icon`),key:n?`checked-icon`:`icon`},[T(()=>n||t)],2)):!this.checked&&(r||t)?(o(),i(`div`,{class:C(`${e}-switch__button-icon`),key:r?`unchecked-icon`:`icon`},[T(()=>r||t)],2)):null},1024)))))),T(()=>h(m,t=>t&&(o(),i(`div`,{key:`checked`,class:C(`${e}-switch__checked`)},[T(()=>t)],2)))),T(()=>h(_,t=>t&&(o(),i(`div`,{key:`unchecked`,class:C(`${e}-switch__unchecked`)},[T(()=>t)],2))))],2)],6)],46,L)}});export{B as t};
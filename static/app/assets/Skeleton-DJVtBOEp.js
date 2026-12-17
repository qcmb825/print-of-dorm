import{L as e,M as t,V as n,X as r,et as i,lt as a,q as o}from"./client-BEiZIFW6.js";import{$t as s,H as c,Qt as l,S as u,W as d,in as f,mt as p,yt as m}from"./motion-BBb5TEae.js";import{a as h,n as g}from"./misc-ILuaUA1n.js";var _=!1;function v(){if(u&&window.CSS&&!_&&(_=!0,`registerProperty`in window?.CSS))try{CSS.registerProperty({name:`--n-color-start`,syntax:`<color>`,inherits:!1,initialValue:`#0000`}),CSS.registerProperty({name:`--n-color-end`,syntax:`<color>`,inherits:!1,initialValue:`#0000`})}catch{}}function y(e){let{heightSmall:t,heightMedium:n,heightLarge:r,borderRadius:i}=e;return{color:`#eee`,colorEnd:`#ddd`,borderRadius:i,heightSmall:t,heightMedium:n,heightLarge:r}}var b={name:`Skeleton`,common:d,self:y},x=l([s(`skeleton`,`
 height: 1em;
 width: 100%;
 transition:
 --n-color-start .3s var(--n-bezier),
 --n-color-end .3s var(--n-bezier),
 background-color .3s var(--n-bezier);
 animation: 2s skeleton-loading infinite cubic-bezier(0.36, 0, 0.64, 1);
 background-color: var(--n-color-start);
 `),l(`@keyframes skeleton-loading`,`
 0% {
 background: var(--n-color-start);
 }
 40% {
 background: var(--n-color-end);
 }
 80% {
 background: var(--n-color-start);
 }
 100% {
 background: var(--n-color-start);
 }
 `)]),S={...c.props,text:Boolean,round:Boolean,circle:Boolean,height:[String,Number],width:[String,Number],size:String,repeat:{type:Number,default:1},animated:{type:Boolean,default:!0},sharp:{type:Boolean,default:!0}},C=o({name:`Skeleton`,inheritAttrs:!1,props:S,setup(t){v();let{mergedClsPrefixRef:n,mergedComponentPropsRef:r}=m(t),i=e(()=>t.size||r?.value?.Skeleton?.size),a=c(`Skeleton`,`-skeleton`,x,b,t,n);return{mergedClsPrefix:n,style:e(()=>{let e=a.value,{common:{cubicBezierEaseInOut:n}}=e,r=e.self,{color:o,colorEnd:s,borderRadius:c}=r,l,{circle:u,sharp:d,round:p,width:m,height:g,text:_,animated:v}=t,y=i.value;y!==void 0&&(l=r[f(`height`,y)]);let b=u?m??g??l:m,x=(u?m??g:g)??l;return{display:_?`inline-block`:``,verticalAlign:_?`-0.125em`:``,borderRadius:u?`50%`:p?`4096px`:d?``:c,width:typeof b==`number`?h(b):b,height:typeof x==`number`?h(x):x,animation:v?``:`none`,"--n-bezier":n,"--n-color-start":o,"--n-color-end":s}})}},render(){let{repeat:e,style:o,mergedClsPrefix:s,$attrs:c}=this,l=r(`div`,i({class:`${s}-skeleton`,style:o},c));return e>1?(a(),n(t,{key:1},[p(()=>g(e,null).map(e=>[l,`
`]))],64)):l}});export{v as n,C as t};
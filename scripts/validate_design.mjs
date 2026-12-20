import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync, statSync} from 'node:fs';
import {resolve} from 'node:path';
import {products,devices,departments,compatibility,findProduct,findDevice,totals,selectProducts,money} from '../design-preview/js/fixtures.mjs';
import {esc,card,fitBadge} from '../design-preview/js/components.mjs';
const base=resolve(import.meta.dirname,'../design-preview');
const read=p=>readFileSync(resolve(base,p),'utf8');
test('fixture identity, monetary integer and taxonomy invariants',()=>{
 assert.equal(new Set(products.map(p=>p.id)).size,6);assert.equal(new Set(devices.map(d=>d.id)).size,3);
 assert.equal(departments.length,9);
 for(const p of products){assert(Number.isSafeInteger(p.priceMinor)&&p.priceMinor>0);assert(departments.some(d=>d[0]===p.category));assert.match(p.model,/^DEMO-/);}
});
test('deterministic compatibility — exact, wrong fit, no evidence, feature-specific',()=>{
 const ch=findProduct('p-charger'),c=findProduct('p-case'),a=findDevice('aster-a1'),b=findDevice('aster-a2'),l=findDevice('mira-l1');
 assert.equal(compatibility(ch,a).status,'yes');assert.equal(compatibility(ch,b).status,'no');assert.equal(compatibility(ch,l).status,'unknown');
 assert.equal(compatibility(c,a).status,'yes');assert.equal(compatibility(c,b).status,'no');assert.equal(compatibility(ch,undefined).status,'unknown');
 assert.equal(compatibility(findProduct('p-audio'),a).status,'unknown');
});
test('integer minor-unit totals; rejects non-positive, non-integer and unknown fixture quantities',()=>{
 assert.deepEqual(totals({'p-charger':2},180000),{items:3700000,delivery:180000,total:3880000});
 assert.deepEqual(totals({'p-cable':-1,'p-bank':1.5,unknown:4}),{items:0,delivery:0,total:0});
 assert.equal(money(1850000),'₦18,500');
});
test('search and sorting, availability, selected-device matches',()=>{
 assert.deepEqual(selectProducts({q:'cable'}).map(p=>p.id),['p-cable']);
 assert.equal(selectProducts({dept:'Power',sort:'price-high'})[0].id,'p-bank');
 assert(!selectProducts({availability:true}).some(p=>!p.available));
 assert.equal(selectProducts({fit:true,device:'aster-a2'}).length,0);
 assert(selectProducts({fit:true,device:'aster-a1'}).every(p=>compatibility(p,findDevice('aster-a1')).status==='yes'));
});
test('shared markup escapes user text and labels fictional records',()=>{
 assert.equal(esc('<img "x">'),'&lt;img &quot;x&quot;&gt;');
 const s=card(products[0],{device:'aster-a2',compare:[]});
 assert.match(s,/Concept price/);assert.match(s,/Demo incompatible/);assert.match(s,/aria-label/);
 assert.match(fitBadge(products[0],''),/Choose a device/);
});
test('six original vector directions and reversible assets exist',()=>{
 const list=readdirSync(resolve(base,'brand')).filter(s=>/^0[1-6]-.*\.svg$/.test(s));assert.equal(list.length,6);
 for(const f of list){assert.match(read('brand/'+f),/<svg/);assert.match(read('brand/'+f),/viewBox/)}
 for(const f of ['lockup.svg','lockup-inverse.svg','lockup-mono.svg','lockup-vertical.svg','symbol.svg','favicon.svg','app-icon.svg','engraving.svg','packaging.svg','wordmark.svg'])assert.match(read('brand/'+f),/<svg/);
});
test('local-only design assets, semantic tokens and navigation guard',()=>{
 const html=read('index.html'),js=read('js/app.mjs'),css=read('styles/tokens.css');
 assert.match(html,/Fictional products, prices and inventory/);assert.match(html,/noindex,nofollow/);
 assert(!/https?:\/\//.test(html));assert(!/\b(fetch|XMLHttpRequest|WebSocket|localStorage|sessionStorage)\s*\(/.test(js));
 assert.match(js,/Object.hasOwn\(routes,r.screen\)/);assert.match(css,/--interactive:var\(--teal\)/);
 assert.match(css,/data-theme="dark"/);assert.match(read('styles/preview.css'),/prefers-reduced-motion/);
});
function contrast(a,b){const l=s=>{let v=s.match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4);return .2126*v[0]+.7152*v[1]+.0722*v[2]};let x=l(a),y=l(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
test('WCAG contrast for specified token pairs, not whole-page compliance',()=>{
 const pairs=[['172321','f8faf8'],['465751','ffffff'],['53625e','ffffff'],['ffffff','14665c'],['ffffff','254c7c'],['ffffff','765027'],['942b2b','f9e8e5'],['754b05','fcf2dc'],['f8faf8','1b2b28'],['102a24','a8e0d0'],['1c6b9b','ffffff'],['788982','ffffff']];
 for(const [a,b] of pairs){let ratio=contrast(a,b);console.log(a,b,ratio.toFixed(2));assert(ratio>= (a==='788982'?3:4.5))}
});
test('concept media under static budget',()=>{
 assert(statSync(resolve(base,'assets/concept-hero.webp')).size<70000);assert(statSync(resolve(base,'assets/concept-products.webp')).size<80000)
});

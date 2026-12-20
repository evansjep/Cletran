// Public-safe fictional fixtures. Not supplier evidence, actual prices, stock, verified specs, or Cletran-branded real products.
export const departments = [
 ['Mobile','Protection & everyday use','phone'],['Power','Charge & stay connected','power'],['Audio','Listen & communicate','audio'],['Computing','Work & create','computer'],['Smart','Connected living','smart'],['Gaming','Play & perform','game'],['Creator','Capture & express','camera'],['Connect','Network & access','connect'],['Essentials','Organise & care','box']
];
export const products = Object.freeze([
 {id:'p-cable',name:'Braided USB-C cable',category:'Power',family:'Cables',brand:'Concept Studio',model:'DEMO-C01',priceMinor:790000,media:0,desc:'A demonstration cable for everyday charging and data.',spec:{Connector:'USB-C to USB-C',Length:'1 m (fixture)',Power:'Up to 60 W (fixture)',Protocol:'USB PD (fixture)'},port:'usb-c',protocol:'pd',power:60,available:true,variant:'Graphite'},
 {id:'p-charger',name:'Compact wall charger',category:'Power',family:'Chargers',brand:'Concept Studio',model:'DEMO-C02',priceMinor:1850000,media:1,desc:'A compact charging concept with a UK-style plug and single USB-C output.',spec:{Connector:'USB-C output',Plug:'UK-style concept',Power:'20 W (fixture)',Protocol:'USB PD (fixture)',Included:'Charger only (fixture)'},port:'usb-c',protocol:'pd',power:20,available:true,variant:'Chalk'},
 {id:'p-bank',name:'Pocket power bank',category:'Power',family:'Power banks',brand:'Concept Studio',model:'DEMO-P01',priceMinor:2840000,media:2,desc:'An illustrative everyday portable charging product.',spec:{Connector:'USB-C output',Capacity:'10,000 mAh (fixture)',Power:'15 W (fixture)',Protocol:'USB PD (fixture)'},port:'usb-c',protocol:'pd',power:15,available:true,variant:'Graphite'},
 {id:'p-audio',name:'True wireless earbuds',category:'Audio',family:'Wireless audio',brand:'Concept Studio',model:'DEMO-A01',priceMinor:3590000,media:3,desc:'A demonstration in-ear wireless audio concept.',spec:{Connection:'Bluetooth (fixture)',Included:'Charging case (fixture)',Battery:'Not verified',Codec:'Not verified'},radio:'bt',available:true,variant:'Onyx'},
 {id:'p-stand',name:'Adjustable desk stand',category:'Mobile',family:'Stands',brand:'Concept Studio',model:'DEMO-M01',priceMinor:980000,media:4,desc:'A foldable desktop accessory concept; fit limitations need actual testing.',spec:{Material:'Aluminium concept',Fit:'Requires dimensions and stability test',Adjustment:'Foldable (fixture)'},available:true,variant:'Slate'},
 {id:'p-case',name:'Translucent protective case',category:'Mobile',family:'Protection',brand:'Concept Studio',model:'DEMO-M02',priceMinor:1200000,media:5,desc:'An illustrative exact-model protective accessory.',spec:{Material:'Translucent polymer concept',Fit:'Aster A1 only (fictional rule)',Protection:'Not independently tested'},fit:'aster-a1',available:false,variant:'Smoke'}
]);
export const devices = Object.freeze([
 {id:'aster-a1',manufacturer:'Aster (fictional)',family:'A Series',model:'Aster A1',port:'usb-c',protocol:'pd',power:20,radio:'bt'},
 {id:'aster-a2',manufacturer:'Aster (fictional)',family:'A Series',model:'Aster A2',port:'legacy',protocol:'legacy',power:10,radio:'bt'},
 {id:'mira-l1',manufacturer:'Mira (fictional)',family:'L Series',model:'Mira L1',port:'usb-c',protocol:'pd',power:65,radio:'bt'}
]);
export const findProduct = id => products.find(p=>p.id===id);
export const findDevice = id => devices.find(d=>d.id===id);
export const money = minor => '₦'+(minor/100).toLocaleString('en-NG',{maximumFractionDigits:2,minimumFractionDigits:0});
export function compatibility(product,device){
 if(!device)return {status:'unknown',label:'Choose a device',reason:'Compatibility has not been evaluated.'};
 if(product.fit)return product.fit===device.id?{status:'yes',label:'Demo fit match',reason:'Exact fictional model rule matches; physical fit is not tested.'}:{status:'no',label:'Demo incompatible',reason:'The fictional accessory fit is restricted to a different model.'};
 if(product.port){if(product.port!==device.port)return {status:'no',label:'Demo incompatible',reason:'Connector mismatch in fixture rules.'};
 if(product.protocol!==device.protocol)return {status:'unknown',label:'Demo unknown',reason:'No shared charging profile in the fixture.'};
 if(product.power<device.power)return {status:'unknown',label:'Demo conditional',reason:'Illustrative power limit below device requirement; actual charging or operation needs verification.'};
 return {status:'yes',label:'Demo match',reason:'Fixture connector/profile align. Not physical validation or a fast-charge guarantee.'};}
 if(product.radio && device.radio===product.radio)return {status:'unknown',label:'Demo conditional',reason:'Fixture radio aligns; codec, pairing and features are not verified.'};
 return {status:'unknown',label:'Demo unknown',reason:'Exact dimensions or features need verification.'};
}
export function totals(cart,delivery=0){const items=Object.entries(cart).reduce((a,[id,q])=>{const p=findProduct(id);return p&&Number.isInteger(q)&&q>0?a+p.priceMinor*q:a},0);return {items,delivery,total:items+delivery}}
export function selectProducts({dept='',q='',price='any',availability=false,brand='',family='',fit=false,device='',sort='recommended'}={}){
 const d=findDevice(device),query=q.toLowerCase().trim();
 let items=products.filter(p=>(!dept||p.category===dept)&&(!query||[p.name,p.category,p.family,p.brand,p.model,...Object.values(p.spec)].join(' ').toLowerCase().includes(query))&&(!availability||p.available)&&(!brand||p.brand===brand)&&(!family||p.family===family)&& (price==='any'||(price==='under20'?p.priceMinor<2000000:p.priceMinor>=2000000))&&(!fit||(d&&compatibility(p,d).status==='yes')));
 if(sort==='price-low')items.sort((a,b)=>a.priceMinor-b.priceMinor);
 if(sort==='price-high')items.sort((a,b)=>b.priceMinor-a.priceMinor);
 return items;
}

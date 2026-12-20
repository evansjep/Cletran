import {test} from "node:test";
import {strict as assert} from "node:assert";
import {parseSearch,likePattern,pageBounds,shopHref} from "../lib/catalogue-query.ts";
test("search normalizes allowlisted field, sort, and page",()=>{
 assert.deepEqual(parseSearch({q:" charger ",field:"sku",sort:"price-high",page:"2"}),{q:"charger",field:"sku",sort:"price-high",page:2,valid:true});
 assert.deepEqual(pageBounds(2),{from:12,to:24});
});
test("rejects wildcard, excessive and repeated queries",()=>{
 for(const q of ["%","*",String.raw`a\b`,"a".repeat(81),["a","b"]]) assert.equal(parseSearch({q}).valid,false);
 assert.equal(likePattern("USB_C"),"%USB\\_C%");
});
test("rejects arbitrary column and unbounded page",()=>{
 assert.equal(parseSearch({field:"private_contact",page:"999",sort:"secret"}).field,"name");
 assert.equal(parseSearch({page:"999"}).page,100);
 assert.equal(parseSearch({page:"-5"}).page,1);
});
test("page links preserve encoded search and device",()=>{
 assert.equal(shopHref(parseSearch({q:"USB C",field:"sku",sort:"price-low"}),2,"a"),"/shop?q=USB+C&field=sku&sort=price-low&page=2&device=a");
});

import { test,expect } from "@playwright/test";
const native=process.env.CLETRAN_NATIVE_ACCEPTANCE==="1";
test("corporate and shop responsive layouts",async({page})=>{
 for(const width of [320,360,390,430,768,1024,1440]){
  await page.setViewportSize({width,height:900});
  for(const route of ["/","/shop","/login"]){
   await page.goto(route);await expect(page.locator("h1")).toBeVisible();
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
  }
 }
});
test("unconfigured state exposes no invented catalogue or account operations",async({page})=>{
 test.skip(native,"Live disposable local stack under native acceptance");
 await page.goto("/shop");await expect(page.getByText("Local database not configured")).toBeVisible();
 await page.goto("/cart");await expect(page).toHaveURL(/\/login\?notice=local-only/);
 await expect(page.getByText("Local Supabase is not configured.",{exact:false})).toBeVisible();
});
test("native signed login, database catalogue, compatibility, cart, reservation and cancellation",async({page})=>{
 test.skip(!native,"Requires isolated Supabase and prepared synthetic accounts");
 await page.goto("/shop");await expect(page.getByRole("heading",{name:"Synthetic charger"}).first()).toBeVisible();
 await expect(page.getByText("TEST-HIDDEN")).toHaveCount(0);
 await page.getByRole("link",{name:"Product details"}).first().click();
 await page.getByLabel("Check device compatibility").selectOption({label:"Demo A · NG"});await page.getByRole("button",{name:"Check compatibility"}).click();
 await expect(page.getByText("Verified in local evidence")).toBeVisible();
 await page.getByLabel("Check device compatibility").selectOption({label:"Demo B · NG"});await page.getByRole("button",{name:"Check compatibility"}).click();
 await expect(page.getByText("Incompatible",{exact:true})).toBeVisible();
 await page.goto("/login");await page.getByLabel("Email").fill("browser-a@example.invalid");
 await page.getByLabel("Password").fill("SyntheticAcceptance-Local-Only-2026!");
 await page.getByRole("button",{name:"Sign in",exact:true}).click();await expect(page.getByRole("heading",{name:"My Cletran."})).toBeVisible();
 await page.goto("/shop/30000000-0000-4000-8000-000000000001");
 await page.getByRole("button",{name:"Add to development cart"}).click();await expect(page.getByRole("heading",{name:"Your cart."})).toBeVisible();
 await expect(page.getByText("Synthetic charger",{exact:true})).toBeVisible();
 await page.getByRole("button",{name:"Reserve simulated order"}).click();
 await expect(page.getByText("Development order reserved. No payment has been collected.")).toBeVisible();
 const orderLink=page.getByRole("link",{name:/^Order [0-9a-f]{8}$/}).first();const orderHref=await orderLink.getAttribute("href");await orderLink.click();
 await expect(page.getByRole("heading",{name:"Purchased items"})).toBeVisible();
 await expect(page.getByText("Items (tax included)")).toBeVisible();await expect(page.getByText("Synthetic charger",{exact:true})).toBeVisible();await page.getByRole("link",{name:"Your account",exact:false}).click();
 await page.getByRole("button",{name:"Cancel reservation"}).click();
 await expect(page.getByText("Order cancelled.",{exact:true})).toBeVisible();
 await page.getByRole("button",{name:"Sign out"}).click();await expect(page).toHaveURL(/\/login/);
 await page.goto("/account");await expect(page).toHaveURL(/\/login\?notice=sign-in/);
 await page.getByLabel("Email").fill("api-b@example.invalid");await page.getByLabel("Password").fill("SyntheticAcceptance-Local-Only-2026!");await page.getByRole("button",{name:"Sign in",exact:true}).click();await expect(page.getByRole("heading",{name:"My Cletran."})).toBeVisible();
 expect(orderHref).toBeTruthy();await page.goto(orderHref!);await expect(page.getByRole("heading",{name:"Purchased items"})).toHaveCount(0);await expect(page.getByText("This page could not be found.",{exact:false})).toBeVisible();
});

test("native server pagination, SKU search and device evidence",async({page})=>{
 test.skip(!native,"Requires expanded isolated catalogue fixtures");
 await page.goto("/shop");
 await expect(page.getByRole("link",{name:"Product details"})).toHaveCount(12);
 await page.getByRole("link",{name:"Next",exact:true}).click();await expect(page.getByText("Page 2",{exact:true})).toBeVisible();
 await expect(page.getByRole("link",{name:"Product details"})).toHaveCount(2);
 await page.getByRole("link",{name:"Product details"}).last().click();await expect(page.getByText("TEST-PAGE-13",{exact:true})).toBeVisible();
 await page.goto("/shop");
 await page.getByLabel("Search catalogue").fill("TEST-CHARGER");await page.getByLabel("Search field").selectOption("sku");
 await page.getByLabel("Check charging compatibility").selectOption({label:"Demo A · NG"});await page.getByRole("button",{name:"Search",exact:true}).click();
 await expect(page.getByRole("link",{name:"Product details"})).toHaveCount(1);await expect(page.getByText("Verified in local evidence")).toBeVisible();
 await page.getByLabel("Check charging compatibility").selectOption({label:"Demo B · NG"});await page.getByRole("button",{name:"Search",exact:true}).click();await expect(page.getByText("Incompatible",{exact:true})).toBeVisible();
 await page.goto("/shop?q=%25");await expect(page.getByText("Invalid search")).toBeVisible();
});
test("native ownership record is visible only to its owner",async({page})=>{
 test.skip(!native,"Requires signed synthetic fulfilled record");
 await page.goto("/login");await page.getByLabel("Email").fill("api-a@example.invalid");await page.getByLabel("Password").fill("SyntheticAcceptance-Local-Only-2026!");await page.getByRole("button",{name:"Sign in",exact:true}).click();
 const link=page.getByRole("link",{name:"View warranty record"});await expect(link).toHaveCount(1);const href=await link.getAttribute("href");await link.click();
 await expect(page.getByRole("heading",{name:"Warranty record."})).toBeVisible();await expect(page.getByText("Synthetic warranty; no real coverage",{exact:true})).toBeVisible();
 await page.getByRole("link",{name:"Your account",exact:false}).click();await page.getByRole("button",{name:"Sign out"}).click();
 await page.getByLabel("Email").fill("api-b@example.invalid");await page.getByLabel("Password").fill("SyntheticAcceptance-Local-Only-2026!");await page.getByRole("button",{name:"Sign in",exact:true}).click();await expect(page.getByRole("heading",{name:"My Cletran."})).toBeVisible();
 expect(href).toBeTruthy();await page.goto(href!);await expect(page.getByText("Synthetic warranty; no real coverage",{exact:true})).toHaveCount(0);await expect(page.getByText("This page could not be found.",{exact:false})).toBeVisible();
});

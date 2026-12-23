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

test("native comparison and technology-set review use recorded specifications",async({page})=>{
 test.skip(!native,"Requires isolated typed specification fixtures");
 await page.goto("/shop");
 await page.getByRole("checkbox",{name:/TEST-CHARGER/}).check();
 await page.getByRole("checkbox",{name:/TEST-PAGE-01/}).check();
 await page.getByRole("link",{name:"Compare 2 products"}).click();
 await expect(page.getByRole("heading",{name:"Compare technology."})).toBeVisible();
 await expect(page.getByText("30 W",{exact:true})).toBeVisible();
 await expect(page.getByText("18 W",{exact:true})).toBeVisible();
 await expect(page.getByText("No",{exact:true})).toBeVisible();
 await expect(page.getByText("Not recorded",{exact:true}).first()).toBeVisible();
 for(const width of [320,360,390,430,768,1024,1440]){await page.setViewportSize({width,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();}
 await page.setViewportSize({width:390,height:900});
 await page.getByRole("link",{name:"Review as a technology set"}).click();
 await page.getByLabel("Select device").selectOption({label:"Demo A · NG"});
 await page.getByRole("button",{name:"Review charging"}).click();
 await expect(page.getByRole("status")).toContainText("Unverified");
 await expect(page.getByText("Estimated one-of-each total:",{exact:false})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
 await page.goto("/shop/30000000-0000-4000-8000-000000000001?device=60000000-0000-4000-8000-000000000003&feature=physical_fit");
 await expect(page.getByRole("status")).toContainText("Unverified");
 await expect(page.getByText("30 W",{exact:true})).toBeVisible();
 await page.goto("/shop/compare?items=invalid");await expect(page.getByRole("status")).toContainText("Comparison unavailable");
});
test("native care isolation and staff denial",async({page})=>{
 test.skip(!native,"Requires local synthetic care accounts");
 await page.goto("/login");
 await page.getByLabel("Email").fill("api-a@example.invalid");await page.getByLabel("Password").fill("SyntheticAcceptance-Local-Only-2026!");
 await page.getByRole("button",{name:"Sign in",exact:true}).click();
 await page.getByRole("link",{name:"Care and return records"}).click();
 await expect(page.getByText("warranty · open",{exact:true})).toBeVisible();
 await expect(page.getByText("Quantity 1 · requested",{exact:true})).toBeVisible();
 await expect(page.getByText("Synthetic private description")).toHaveCount(0);
 await page.goto("/admin");await expect(page.getByRole("heading",{name:"Staff operations unavailable"})).toBeVisible();
 await page.goto("/account");await page.getByRole("button",{name:"Sign out"}).click();
 await page.getByLabel("Email").fill("api-b@example.invalid");await page.getByLabel("Password").fill("SyntheticAcceptance-Local-Only-2026!");
 await page.getByRole("button",{name:"Sign in",exact:true}).click();
 await expect(page.getByRole("heading",{name:"My Cletran."})).toBeVisible();
 await page.goto("/account/care");await expect(page.getByText("No recorded support cases.")).toBeVisible();await expect(page.getByText("No recorded returns.")).toBeVisible();
});

test("disconnected comparison and admin fail closed",async({page})=>{
 test.skip(native,"Disconnected-only gate");
 await page.goto("/shop/compare?items=invalid");await expect(page.getByRole("status")).toContainText("Comparison unavailable");
 await page.goto("/admin");await expect(page).toHaveURL(/\/login\?notice=local-only/);
});

test("native care request submission is owned and does not promise approval",async({page})=>{
 test.skip(!native,"Requires isolated synthetic care account");
 await page.goto("/login");await page.getByLabel("Email").fill("care-browser@example.invalid");await page.getByLabel("Password").fill("SyntheticAcceptance-Local-Only-2026!");await page.getByRole("button",{name:"Sign in",exact:true}).click();
 await page.getByRole("link",{name:"Care and return records"}).click();
 await page.getByLabel("Case type").selectOption("technical");
 await page.getByLabel("Issue description").fill("Synthetic browser support request");
 await page.getByRole("button",{name:"Submit development case"}).click();
 await expect(page.getByText("Development request recorded.")).toBeVisible();
 await expect(page.getByText("technical · open",{exact:true})).toBeVisible();
 await page.getByLabel("Return reason").fill("Synthetic over-quantity attempt");
 await page.getByRole("button",{name:"Submit development return"}).click();
 await expect(page.getByRole("alert").filter({hasText:"Request could not be recorded"})).toBeVisible();
 await page.goto("/admin/operations");await expect(page.getByRole("heading",{name:"Operations unavailable"})).toBeVisible();
});

test("native organization buyer requests quote without checkout",async({page})=>{
 test.skip(!native,"Requires local synthetic organization membership");
 await page.goto("/login");await page.getByLabel("Email").fill("business-browser@example.invalid");await page.getByLabel("Password").fill("SyntheticAcceptance-Local-Only-2026!");
 await page.getByRole("button",{name:"Sign in",exact:true}).click();await expect(page.getByRole("heading",{name:"My Cletran."})).toBeVisible();await page.goto("/account/business");
 await expect(page.getByRole("heading",{name:"Business quotations."})).toBeVisible();
 await page.getByRole("combobox",{name:"Organization",exact:true}).selectOption({label:"Synthetic signed org"});await page.getByRole("combobox",{name:"Product",exact:true}).selectOption({value:"30000000-0000-4000-8000-000000000001"});
 await page.getByLabel("Quantity").fill("3");await page.getByLabel("Reason").fill("Synthetic browser quote request");
 await page.getByRole("button",{name:"Request quote"}).click();await expect(page.getByRole("status")).toContainText("Development operation recorded.");
 await expect(page.getByText("TEST-CHARGER · Quantity 3 · requested",{exact:true})).toBeVisible();
 await expect(page.getByRole("button",{name:"Create organization cart draft"})).toHaveCount(0);
 await page.goto("/admin/expansion");await expect(page.getByRole("heading",{name:"Expanded operations unavailable"})).toBeVisible();
});

test("repository route access, navigation landmarks and keyboard affordances",async({page})=>{
 // Public and unavailable routes must remain readable without account or mutation.
 await page.setViewportSize({width:390,height:844});
 for(const route of ["/","/shop","/login","/signup"]){
  await page.goto(route);await expect(page.locator("main")).toHaveCount(1);
  await expect(page.getByRole("navigation",{name:"Main navigation"})).toBeVisible();
  await expect(page.locator("h1")).toHaveCount(1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 }
 await page.goto("/");
 await page.keyboard.press("Tab");
 await expect(page.getByRole("link",{name:"Skip to content"})).toBeFocused();
 await page.keyboard.press("Enter");
 expect(await page.evaluate(()=>document.activeElement?.id==="main"||location.hash==="#main")).toBeTruthy();
 for(const route of ["/cart","/account","/account/business","/account/care","/account/security","/admin","/admin/operations","/admin/governance","/admin/expansion","/admin/evidence","/admin/reconciliation"]){
  await page.goto(route);await expect(page).toHaveURL(/\/login\?notice=(local-only|sign-in)/);
 }
});

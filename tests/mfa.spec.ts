import {test,expect} from "@playwright/test";
import {createHmac} from "node:crypto";
const native=process.env.CLETRAN_NATIVE_ACCEPTANCE==="1";
function totp(secret:string):string{
 const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
 let bits=0,buffer=0;const bytes:number[]=[];
 for(const character of secret.toUpperCase().replace(/=+$/,"")){
  const value=alphabet.indexOf(character);if(value<0)throw new Error("Invalid synthetic setup key");
  buffer=(buffer<<5)|value;bits+=5;
  if(bits>=8){bits-=8;bytes.push((buffer>>bits)&255);}
 }
 const counter=Buffer.alloc(8);counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));
 const hash=createHmac("sha1",Buffer.from(bytes)).update(counter).digest();
 return String((hash.readUInt32BE(hash[hash.length-1]&15)&0x7fffffff)%1000000).padStart(6,"0");
}
const pause=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
test("real signed authenticator enrollment and subsequent staff step-up",async({page})=>{
 test.skip(!native,"Requires isolated synthetic identity and local TOTP");
 test.setTimeout(100000);
 const login=async()=>{
  await page.goto("/login");await page.getByLabel("Email").fill("api-staff@example.invalid");await page.getByLabel("Password").fill("SyntheticAcceptance-Local-Only-2026!");
  await page.getByRole("button",{name:"Sign in",exact:true}).click();await expect(page.getByRole("heading",{name:"My Cletran."})).toBeVisible();
  await page.goto("/admin");await expect(page.getByRole("heading",{name:"Staff operations unavailable"})).toBeVisible();
  await page.getByRole("link",{name:"Verify your authenticator"}).click();
 };
 await login();await page.getByRole("button",{name:"Set up authenticator"}).click();
 const setup=page.getByTestId("totp-setup-key");await expect(setup).toBeVisible();const secret=(await setup.textContent())!;
 if(Date.now()%30000>25000)await pause(31000-Date.now()%30000);
 const firstStep=Math.floor(Date.now()/30000);
 await page.getByLabel("Authenticator code").fill(totp(secret));await page.getByRole("button",{name:"Verify authenticator"}).click();
 await expect(page.getByText("Authenticator verified for this session.")).toBeVisible();
 await page.getByRole("link",{name:"Continue to staff operations"}).click();
 await expect(page.getByRole("heading",{name:"Operations overview."})).toBeVisible();
 await expect(page.getByText("TEST-CHARGER",{exact:true})).toBeVisible();
 await expect(page.getByText("Synthetic unassigned warehouse")).toHaveCount(0);
 await page.getByRole("link",{name:"Open controlled operations"}).click();
 await expect(page.getByRole("heading",{name:"Controlled operations."})).toBeVisible();
 await expect(page.getByRole("heading",{name:"Receive into quarantine"})).toBeVisible();
 await expect(page.getByRole("heading",{name:"Simulated settlement review"})).toHaveCount(0);
 await page.goto("/admin/governance");
 await expect(page.getByRole("heading",{name:"Institutional operations."})).toBeVisible();
 await expect(page.getByRole("heading",{name:"Return disposition"})).toBeVisible();
 await expect(page.getByRole("heading",{name:"Staff appointments"})).toHaveCount(0);
 await expect(page.getByRole("heading",{name:"Simulated refund review"})).toHaveCount(0);
 await page.goto("/admin/expansion");
 await expect(page.getByRole("heading",{name:"Catalogue, access & fulfillment."})).toBeVisible();
 await expect(page.getByRole("heading",{name:"Catalogue evidence"})).toBeVisible();
 await expect(page.getByRole("heading",{name:"Governed warehouse access"})).toHaveCount(0);
 await expect(page.getByRole("button",{name:"Create synthetic product draft"})).toBeVisible();
 await expect(page.getByRole("combobox",{name:"Category",exact:true})).toBeVisible();
 await page.getByRole("combobox",{name:"Category",exact:true}).selectOption({label:"Synthetic chargers"});
 await page.getByRole("combobox",{name:"Brand",exact:true}).selectOption({label:"Synthetic Test Brand"});
 await page.getByRole("combobox",{name:"Warranty",exact:true}).selectOption({index:1});
 await page.getByLabel("Product name").fill("Synthetic browser catalogue");
 await page.getByLabel("SKU",{exact:true}).fill("SYNTHETIC-BROWSER-TEST");
 await page.getByLabel("Synthetic evidence reference",{exact:true}).first().fill("synthetic-browser-evidence");
 await page.getByLabel("Reason",{exact:true}).first().fill("Synthetic browser draft");
 await page.getByRole("button",{name:"Create synthetic product draft"}).click();
 await expect(page.getByRole("status")).toContainText("Development operation recorded");
 await expect(page.getByRole("heading",{name:"Synthetic browser catalogue"})).toBeVisible();
 await page.goto("/account");await page.getByRole("button",{name:"Sign out"}).click();
 await login();await expect(page.getByLabel("Authenticator",{exact:true})).toBeVisible();
 if(Math.floor(Date.now()/30000)===firstStep||Date.now()%30000>25000)await pause(31000-Date.now()%30000);
 await page.getByLabel("Authenticator code").fill(totp(secret));await page.getByRole("button",{name:"Verify authenticator"}).click();
 await expect(page.getByText("Authenticator verified for this session.")).toBeVisible();
 await page.goto("/admin");await expect(page.getByRole("heading",{name:"Operations overview."})).toBeVisible();
});

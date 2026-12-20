import { defineConfig } from "@playwright/test";
export default defineConfig({
 testDir:"./tests",testMatch:"**/*.spec.ts",workers:1,retries:0,
 use:{baseURL:"http://127.0.0.1:3000",headless:true,launchOptions:process.env.CLETRAN_CHROMIUM_PATH?{executablePath:process.env.CLETRAN_CHROMIUM_PATH}:{},trace:"retain-on-failure"},
 webServer:{command:"npm run start -- --hostname 127.0.0.1 --port 3000",url:"http://127.0.0.1:3000",reuseExistingServer:false,timeout:60000},
});

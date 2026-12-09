import {test,expect} from "@playwright/test";
// Runs after office.spec.ts on the same disposable database (that spec creates the fixture owner).
test("ochtendscherm en organigram: beslissen in één klik, wie doet wat",async({page})=>{
 await page.goto("/login");
 await page.getByRole("button",{name:"Wachtwoord gebruiken"}).click();
 await page.getByLabel("E-mailadres").fill("owner@example.test");
 await page.getByLabel("Wachtwoord",{exact:true}).fill("Disposable-E2E-Password-9921");
 await page.getByRole("button",{name:"Aanmelden",exact:true}).click();
 await expect(page).toHaveURL(/\/office$/,{timeout:30000});
 await page.setViewportSize({width:1440,height:1000});

 // A real pending owner decision, created through the normal API.
 const created=await page.request.post("/api/agency/approvals",{headers:{origin:"http://localhost:3200"},data:{companyId:"gevelzorg",monthlyLimitMicroUsd:1000000,reason:"Testvoorstel voor het ochtendscherm"}});
 expect(created.status()).toBe(201);
 await page.reload();

 const today=page.locator(".td");
 await expect(today.getByRole("heading",{level:2})).toHaveText(/^\d+ beslissing(en)?\.$/,{timeout:30000});
 const cards=today.locator(".td-card");
 const before=await cards.count();
 expect(before).toBeGreaterThan(0);
 const snap=await (await page.request.get("/api/agency/snapshot")).json();
 await expect(today.locator(".td-departments li")).toHaveCount(snap.departments.length);
 await expect(today.getByRole("heading",{name:"Agentlog vandaag"})).toBeVisible();
 await expect(page.locator(".intro-overlay")).toHaveCount(0,{timeout:10000});
 await today.screenshot({path:"test-results/today-desktop.png"});

 const org=page.locator(".oc");
 await expect(org.getByRole("heading",{name:`${snap.employees.filter((e:{role:string})=>e.role!=="reserve").length} AI-medewerkers · 1 mens`})).toBeVisible();
 // Lean team (owner request 25 Nov): core roles visible, paused profiles folded away with history kept.
 // All nine businesses (owner 28 Nov): GevelZorg, six lean brands plus pleisterwerken, and De Lille Ventures for online services and trade.
 await expect(org.getByText("Closer · mailt en haalt deals binnen")).toHaveCount(7);
 await expect(org.getByText("Google Ads-analist")).toHaveCount(1);
 await expect(org.getByText("Marketeer · Google Ads, social media en website")).toHaveCount(6);
 await expect(org.getByText(/gepauzeerde profielen/).first()).toBeVisible();
 for(const name of ["KeukensVoordeel","SteigerDirect","Ramen & Deuren Voordeel","BadkamerVoordeel","BinnendeurenVoordeel","Pleisterwerken (naam volgt)"])await expect(org.locator(".oc-company:not(.oc-company-paused)").filter({hasText:name})).toHaveCount(1);
 await expect(org.locator(".oc-company-paused")).toHaveCount(0);
 await expect(org.locator(".oc-ventures")).toContainText("Handel en Marktplaatsen");
 await expect(org.locator(".oc-ventures")).toContainText("Diensten en Technologie");
 // Owner 28 Nov: dropshipping stopped; kept as history, marked as stopped.
 await expect(org.locator(".oc-ventures .oc-vrow-retired")).toContainText("Dropshipping");
 // Company register panel on the home page.
 await expect(page.getByRole("heading",{name:/Alle bouw- en vastgoedbedrijven/})).toBeVisible();
 await expect(page.getByRole("button",{name:"Wacht op KBO-bestand"})).toBeDisabled();
 const kbo=await (await page.request.get("/api/agency/kbo")).json();
 expect(kbo.total).toBe(0);expect(kbo.extractReady).toBe(false);
 const fullyPaused=(c:string)=>snap.employees.filter((e:{company_id:string})=>e.company_id===c).every((e:{role:string})=>e.role==="reserve");
 await expect(org.locator(".oc-row")).toHaveCount(snap.employees.filter((e:{department_id:string|null;company_id:string})=>e.department_id&&!fullyPaused(e.company_id)).length);
 await expect(org.getByText("de enige mens · beslist")).toBeVisible();
 await org.screenshot({path:"test-results/orgchart-desktop.png"});

 await cards.filter({hasText:"Testvoorstel voor het ochtendscherm"}).getByRole("button",{name:"Goedkeuren"}).click();
 await expect(cards).toHaveCount(before-1,{timeout:30000});

 await page.setViewportSize({width:375,height:812});
 await page.reload();
 await expect(page.locator(".td h2")).toBeVisible({timeout:30000});
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
 expect(overflow).toBeLessThanOrEqual(0);
 await expect(page.locator(".intro-overlay")).toHaveCount(0,{timeout:10000});
 await page.locator(".td").screenshot({path:"test-results/today-mobile.png"});
 await page.locator(".oc").screenshot({path:"test-results/orgchart-mobile.png"});
});

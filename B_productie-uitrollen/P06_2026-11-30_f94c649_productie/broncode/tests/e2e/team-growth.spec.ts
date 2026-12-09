import {test,expect} from "@playwright/test";
// Runs after office.spec.ts on the same disposable database (that spec creates the fixture owner).
test("managers aan het stuur: mindset, doelen, eigen initiatief en gesprek",async({page})=>{
 await page.goto("/login");
 await page.getByRole("button",{name:"Wachtwoord gebruiken"}).click();
 await page.getByLabel("E-mailadres").fill("owner@example.test");
 await page.getByLabel("Wachtwoord",{exact:true}).fill("Disposable-E2E-Password-9921");
 await page.getByRole("button",{name:"Aanmelden",exact:true}).click();
 await expect(page).toHaveURL(/\/office$/,{timeout:30000});
 await page.setViewportSize({width:1440,height:1000});
 await expect(page.getByRole("heading",{name:"Zelf opdrachten, eigen doelen, vrij bij te sturen"})).toBeVisible({timeout:30000});
 const panel=page.locator(".tg-managers");
 await expect(panel.getByText("Charlotte De Vos",{exact:true})).toBeVisible();
 await expect(panel.getByText("Mathieu De Bruyne",{exact:true})).toBeVisible();
 await expect(panel.getByText("Rendabele particuliere offerteaanvragen")).toBeVisible();
 await expect(panel.getByText("Rendabele B2B-samenwerkingen")).toBeVisible();
 await panel.screenshot({path:"test-results/managers-desktop.png"});

 const snap=await (await page.request.get("/api/agency/snapshot")).json();
 // 23 GevelZorg profiles plus 13 De Lille Ventures employees (28 November: dropshipping removed, IronDeal and PunchSite extra roles), each with its own mindset.
 expect(snap.growth.mindsets.length).toBe(23+13);
 expect(new Set(snap.growth.mindsets.map((m:{mindset:string})=>m.mindset)).size).toBe(23+13);

 await page.goto("/office/employee/marketing-manager?tab=mindset");
 await expect(page.getByRole("heading",{name:"Hoe Charlotte denkt en werkt"})).toBeVisible({timeout:30000});
 await page.getByRole("button",{name:"Mindset aanpassen"}).click();
 await page.getByLabel("Ontwikkelfocus").fill("Elke week één dienstpagina verbeteren op basis van echte zoektermen.");
 await page.getByRole("button",{name:"Opslaan als nieuwe versie"}).click();
 await expect(page.getByText("Versie 2 · Door u aangepast",{exact:true})).toBeVisible({timeout:30000});

 await page.getByText("Zelf een doel vastleggen").click();
 await page.getByLabel("Titel").fill("E2E fixture: gevelreiniging Gent");
 await page.getByLabel("Wat wilt u bereiken").fill("Geïsoleerde testgegevens, geen echt doel.");
 await page.getByRole("button",{name:"Doel vastleggen"}).click();
 await expect(page.getByText("E2E fixture: gevelreiniging Gent")).toBeVisible({timeout:30000});

 await page.getByRole("button",{name:"Nu zelf aan de slag"}).click();
 // Without an OpenAI key the round must honestly wait on "Koppeling nodig" — never a fabricated result.
 await expect.poll(async()=>{const s=await (await page.request.get("/api/agency/snapshot")).json();return s.growth.initiatives.find((i:{manager_id:string})=>i.manager_id==="marketing-manager")?.status;},{timeout:45000}).toBe("waiting_configuration");
 const after=await (await page.request.get("/api/agency/snapshot")).json();
 expect(after.artifacts.some((a:{kind:string})=>a.kind==="initiative_plan")).toBeFalsy();
 expect((await page.request.post("/api/agency/team/initiative",{headers:{origin:"http://localhost:3200"},data:{managerId:"marketing-manager"}})).status()).toBe(409);
 expect((await page.request.post("/api/agency/team/autonomy",{headers:{origin:"https://evil.example"},data:{enabled:false}})).status()).toBe(403);
 expect((await page.request.post("/api/agency/team/goals",{headers:{origin:"http://localhost:3200"},data:{managerId:"director",title:"x",target:"y",metric:"vrij",targetValue:null,priority:1}})).status()).toBe(400);
 await page.reload();
 await expect(page.getByText("Koppeling nodig").first()).toBeVisible({timeout:30000});
 await page.screenshot({path:"test-results/mindset-desktop.png",fullPage:true});

 await page.getByRole("tab",{name:"Chat"}).click();
 await expect(page.getByText(/Babbel vrij met Charlotte/)).toBeVisible();

 await page.setViewportSize({width:390,height:844});
 await page.goto("/office");
 await expect(page.getByRole("heading",{name:"Zelf opdrachten, eigen doelen, vrij bij te sturen"})).toBeVisible({timeout:30000});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
 await page.locator(".tg-managers").screenshot({path:"test-results/managers-mobile.png"});
 await page.goto("/office/employee/b2b-manager?tab=mindset");
 await expect(page.getByRole("heading",{name:"Hoe Mathieu denkt en werkt"})).toBeVisible({timeout:30000});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
});

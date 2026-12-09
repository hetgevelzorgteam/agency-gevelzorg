import { test,expect } from "@playwright/test";
test("Aanmelden, dossiers openen, feedback bewaren en werfregister downloaden",async({page})=>{
  const anonymous=await page.request.get("/ventures/download");
  expect(anonymous.status()).toBe(401);
  await page.goto("/setup");
  await page.getByLabel("Uw naam").fill("Ventures Test");
  await page.getByLabel("Kies uw agency-wachtwoord").fill("Local-Ventures-Test-005!");
  await page.getByRole("button",{name:"Kantoor instellen"}).click();
  await expect(page.getByText("Uw kantoor staat klaar.")).toBeVisible();
  await page.getByRole("link",{name:"Naar aanmelden"}).click();
  await page.getByLabel("E-mailadres").fill("owner@example.test");
  await page.getByLabel("Wachtwoord",{exact:true}).fill("Local-Ventures-Test-005!");
  await page.getByRole("button",{name:"Aanmelden",exact:true}).click();
  await expect(page).toHaveURL(/\/office$/);
  await page.goto("/ventures");
  await expect(page.getByRole("heading",{name:"De Lille Ventures",exact:true})).toBeVisible();
  await page.getByRole("link",{name:/De Lille International Trading/}).click();
  await page.getByText(/Vergelijk één koopvraag met drie kandidaatleveranciers.*Ter beoordeling/).click();
  await expect(page.getByText(/Stad Paderborn, procedure/)).toBeVisible();
  await page.getByRole("link",{name:"Manager Mira De Sutter"}).click();
  await page.getByLabel(/Notitie voor/).fill("Vraag officiële specificaties voor de technische toets.");
  await page.getByRole("button",{name:"Bewaren"}).click();
  await expect(page.getByText("Vraag officiële specificaties voor de technische toets.",{exact:true})).toBeVisible();
  for(const width of [390,768,1280]){
    await page.setViewportSize({width,height:844}); await page.goto("/ventures/kosovo");
    await expect(page.getByText("Voor het gesprek op 17 november")).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
  }
  await page.goto("/ventures/market");await page.getByRole("button",{name:"Testorder aanmaken"}).click();
  for(const stage of ["betaaltest bevestigd","orderbevestiging","verwerking getest","retour aangevraagd","retour beoordeeld","terugbetaling getest"]) {
    await page.getByRole("button",{name:"Teststap · "+stage,exact:true}).click();
    await expect(page.getByText("Kledingtassen (3) · "+stage,{exact:true})).toBeVisible();
  }
  await expect(page.getByText(/· terugbetaling getest/)).toBeVisible();
  await page.reload();await expect(page.getByText(/· terugbetaling getest/)).toBeVisible();
  const file=await page.request.get("/ventures/download");
  expect(file.status()).toBe(200);expect(file.headers()["content-disposition"]).toContain("werfregister-v1.csv");
  expect((await file.text()).split("\r\n").filter(Boolean)).toHaveLength(5);
});

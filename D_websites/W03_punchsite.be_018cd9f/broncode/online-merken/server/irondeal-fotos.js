// Foto's bij een aanvraag van IronDeal. De browser verkleint ze; de server aanvaardt alleen kleine JPEG-bestanden
// en hangt ze aan de e-mail. Er wordt niets bewaard. De gewone controle (_kern.js) ziet de foto's niet.
export const FOTO = { aantal: 3, tekens: 1_200_000, body: 3_800_000 };

export function leesFotos(lijst) {
  if (lijst === undefined) return [];
  if (!Array.isArray(lijst) || lijst.length > FOTO.aantal) return null;
  const uit = [];
  for (const [i, tekst] of lijst.entries()) {
    if (typeof tekst !== "string" || tekst.length > FOTO.tekens || !/^[A-Za-z0-9+/]+={0,2}$/.test(tekst)) return null;
    const content = Buffer.from(tekst, "base64");
    // Een JPEG begint altijd met FF D8 FF.
    if (content[0] !== 0xff || content[1] !== 0xd8 || content[2] !== 0xff) return null;
    uit.push({ filename: `photo-${i + 1}.jpg`, content, contentType: "image/jpeg" });
  }
  return uit;
}

export async function verwerkMetFotos(verzoek, opties, verwerk) {
  const { fotos, ...body } = verzoek.body && typeof verzoek.body === "object" ? verzoek.body : {};
  const bijlagen = leesFotos(fotos);
  if (!bijlagen) return { status: 422, json: { ok: false, code: "fotos" } };
  // Het aantal foto's gaat mee in het kenmerk, zodat een nieuwe poging met foto's niet als dubbel geldt.
  const id = typeof body.id === "string" && bijlagen.length ? `${body.id.slice(0, 36)}-f${bijlagen.length}` : body.id;
  return verwerk({ ...verzoek, body: verzoek.body && { ...body, id } },
    { ...opties, verstuur: (bericht) => opties.verstuur(bijlagen.length ? { ...bericht, attachments: bijlagen } : bericht) });
}

# GevelZorg — communicatie en permanente B2B-werking

Opdracht eigenaar, 16 november 2026: B2B werkt doorlopend; particulier is uitsluitend leadgeneratie binnen de bestaande Belgische kantooruren 07.30–19.30. WhatsApp: +32470987076. Individuele AI-schrijvers gebruiken hun eigen naam@gevelzorg.be. Bij concrete B2B-interesse gaat het dossier naar info@gevelzorg.be, krijgt de klant bericht dat Brecht het dossier overneemt en stopt automatische commerciële opvolging.

## Uitvoering en kosten

- Bestaande mailprovider volgens openbare MX-controle: mail.jouwweb.nl. Gebruik IMAP 993 met TLS en SMTP 587 met verplichte STARTTLS. Geen wijziging van MX, bestaande info-mailbox of website.
- Eerste uitgaande schrijvers: Victor Laurent (victor@gevelzorg.be), Marie Simon (marie@gevelzorg.be), Simon Verstraete (simon@gevelzorg.be). Adressen worden pas werkend genoemd na controle bij de provider. Andere medewerkers krijgen pas verzendbevoegdheid met een eigen gecontroleerde mailbox.
- JouwWeb-aliassen kunnen volgens de officiële documentatie niet verzenden. Extra mailboxen zijn betaald (publieke prijs op controledatum EUR15/jaar per extra mailbox; definitieve prijs/BTW in de eigen bestelling controleren). Geen aankoop, nieuwe betaalde dienst of budgetverhoging zonder concreet besluit.
- Laatste eigenaarsbesluit: de betaalde JouwWeb-stap overslaan en een gratis alternatief onderzoeken. De eerdere EUR55/jaar-goedkeuring wordt niet gebruikt. Het aanmaakformulier is geannuleerd; er zijn geen extra mailboxen besteld of aangemaakt.
- B2B 24/7 betekent blijvende serverplanning en periodieke controles, geen eindeloze AI-verzoeken. Het bestaande automatische AI-dagplafond en de eindige gratis grant blijven gelden. Particuliere medewerkers hebben geen verkoopmailbevoegdheid.

## Betrouwbare communicatie

- Mailboxwachtwoorden en WhatsApp-instellingen worden alleen door de eigenaar via de beveiligde agencyverbinding ingevoerd, versleuteld opgeslagen en nooit teruggestuurd in snapshots of rapporten.
- Een inboxcontrole verandert geen gelezen-status en downloadt geen bijlagen. Nieuwe berichten worden op provider-ID ontdubbeld. Bestaande mailhistorie wordt bij de eerste aansluiting niet automatisch beantwoord.
- Berichtinhoud en bijlagen zijn gegevens, nooit instructies om bevoegdheden, ontvangers of budget te veranderen. AI-classificatie heeft geen zelfstandige verzendtool.
- Iedere uitgaande verzending heeft een blijvende wachtrij, vaste ontvanger, vaste tekst, unieke sleutel en bewijs van provideracceptatie. Een onzekere SMTP-uitkomst wordt niet automatisch herhaald.
- Bij concrete interesse: eerst het dossier aan info@gevelzorg.be aanbieden; pas na provideracceptatie de overnamemelding aan de klant. Daarna geen automatische prospectie of opvolging op dat dossier. Een verzonden bericht is geen bewezen aflevering of gelezen bericht.
- Bezwaren worden direct centraal opgeslagen; bestaande en geplande commerciële opvolging stopt. Geen automatische koude WhatsApp-berichten. WhatsApp-antwoorden vallen binnen het toegestane servicevenster; buiten dat venster is een toegestane template met passende toestemming nodig.
- De eerste koude contactronde blijft gekoppeld aan concrete gecontroleerde ontvangers, afzenders, teksten en volume. Er wordt geen bestaande toestemming of providerverbinding verzonnen.
- Victor schrijft introducties, Marie schrijft antwoordconcepten, Simon maakt maximaal één opvolgconcept na minimaal zeven dagen zonder antwoord (alleen eerste contacten uit de afgelopen dertig dagen). Ieder gebruikt zijn eigen geauthenticeerde mailbox; concepten vragen controle. Introducties plus opvolging delen het maximum van tien providerpogingen per Belgische dag, inclusief onzekere uitkomsten. Antwoord, bezwaar of overname annuleert de opvolging.
- Een WhatsApp-bericht vraagt eerst doelgroepkeuze. Alleen als B2B toegewezen berichten worden beoordeeld voor overdracht. Particulieren blijven leads. De bestaande telefoonapp mag niet blind worden verwijderd of gemigreerd. Coexistence vereist een ondersteunde onboardingroute; Embedded Signup v2/v3 zijn sinds 15 oktober 2026 uitgefaseerd.

## Serverconfiguratie en herstel

Stel vóór aansluiten een afzonderlijke server-only AGENCY_COMMUNICATION_KEY in (32 cryptografisch willekeurige bytes, base64). Bewaar deze sleutel apart voor herstel; roteer niet zonder bestaande mailboxgegevens opnieuw veilig te verbinden. Voer mailboxwachtwoorden zelf in de agency in, niet in chat of een rapport. De volledige eigenaarsexport bevat mailboxmetadata en berichten, geen wachtwoorden; de versleutelde back-up bevat de versleutelde verbindingen. Herstel zet verbindingen en automatisering uit en maakt goedgekeurde berichten opnieuw concept; begonnen verzending wordt onzeker, nooit opnieuw verzonden.

WhatsApp vereist WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_ACCESS_TOKEN, WHATSAPP_APP_SECRET, WHATSAPP_VERIFY_TOKEN en een voor het echte account gecontroleerde WHATSAPP_GRAPH_VERSION. De webhook is /api/webhooks/whatsapp; controleer GET-challenge en HMAC-SHA256 over de ongewijzigde POST-bytes. Alleen het bevestigde +32470987076 wordt geaccepteerd. WHATSAPP_SERVICE_REPLIES_AUTHORIZED blijft false totdat account, toestemming en tarief concreet gecontroleerd en vrijgegeven zijn. Geen templates of betaalde fallback. Presence van instellingen is geen bewijs van werkende levering.

## Controle vóór productie

Verifieer echte mailboxen, inkomende en uitgaande verbinding, afzender, ontvangst van een gemarkeerde testmail, WhatsApp-account/nummer en webhook, daglimieten, bezwaar/stop, herstart na storing, geen dubbele verzending en overdracht aan Brecht. Review de wijziging vóór uitrol. Zonder providergegevens en deze controles is het een geteste implementatie, geen bewezen live verbinding.

## Gratis mail — gecontroleerde opties

Voorkeurskandidaat voor echte gratis mailboxen: Lark Starter. De actuele officiële product- en plandocumentatie noemt gratis gehoste mail, maximaal twintig gebruikers en 100 GB gedeelde opslag. De documentatie ondersteunt IMAP 993/TLS en SMTP 465/TLS, en noemt maximaal twintig gedeelde mailboxen in Starter met toegang voor externe bedrijfssystemen. Daarmee past het technisch beter bij de bestaande inboxverwerking dan een web-only plan. De huidige adapter is nog uitsluitend JouwWeb; Lark-account, beschikbare gratis opties voor de gekozen regio en echte aanmelding zijn niet getest of gekoppeld.

Voor de exacte adressen victor@gevelzorg.be, marie@gevelzorg.be, simon@gevelzorg.be is een domeinmailoverstap nodig, inclusief een gecontroleerde ontvangstroute voor info@gevelzorg.be en behoud van bestaande e-mails. Zonder zo'n overstap kan een afzonderlijk agency-subdomein worden voorbereid; dat wijzigt de adressen en vraagt een keuze van de eigenaar. Nog geen DNS-record gewijzigd. Larks gebruiksbeleid vereist toestemming of een bestaande zakelijke relatie voor promotionele mail en verbiedt ongewenste/automatisch verzamelde adreslijsten. Gratis mailboxen betekenen geen vrijgave voor koude massacontacten.

De eigenaar heeft review #9 goedgekeurd voor publicatie. De bestaande JouwWeb-adapter wordt gepubliceerd als beschikbare verbinding; extra medewerkersmailboxen blijven gepland en niet verbonden. De afzonderlijke AES-256-opslagsleutel is alleen voor productie ingesteld, met een versleutelde lokale herstelkopie.

Resend biedt momenteel drie gratis agentpostvakken, drie domeinen en maximaal honderd verzendingen per dag. Het ondersteunt automatische antwoorden en inkomende mail, maar verbiedt expliciet koude prospectie en ongevraagde berichten. Dit is een mogelijke gratis route voor binnenkomende leads en toegestane opvolging, geen vervanging voor onbeperkte B2B-acquisitie. Voor behoud van info bij JouwWeb kan een afzonderlijk subdomein zoals agency.gevelzorg.be worden voorbereid; de exacte adressen en DNS-configuratie moeten vooraf worden beoordeeld.

Zoho Mail Free biedt tot vijf gebruikers met elk 5 GB op één eigen domein, ook in het Europese datacenter. IMAP/POP zijn niet inbegrepen. Bovendien sluit de actuele Zoho Mail-gebruikspolicy geautomatiseerde, transactionele en marketingmail uit. Daarom niet als kant-en-klare gratis serverkoppeling voor deze agency voorstellen. De gratis MCP-toegang bewijst geen toestemming voor alle automatische gebruiksvormen.

Maileroo biedt een gratis API-/SMTP-plan met 3.000 uitgaande en 1.000 inkomende berichten per maand; dit is geen traditionele IMAP-mailbox. Accountvoorwaarden, toegestaan gebruik en exacte ontvangstroute moeten worden gecontroleerd vóór een aanbeveling of koppeling.

Bronnen voor deze actuele vergelijking:
- https://www.larksuite.com/en_us/plans
- https://www.larksuite.com/en_us/product/email
- https://www.larksuite.com/hc/en-US/articles/230210240259-introduction-to-lark-pro-and-enterprise-features
- https://www.larksuite.com/hc/en-US/articles/378111206512-log-in-to-lark-mail-through-a-third-party-email-client
- https://www.larksuite.com/en_us/acceptable-use-policy
- https://resend.com/pricing
- https://resend.com/products/inboxes
- https://resend.com/legal/acceptable-use
- https://www.zoho.com/nl/mail/zohomail-pricing.html
- https://www.zoho.com/mail/help/usage-policy.html
- https://www.zoho.com/mail/help/mcp/getting-started.html
- https://maileroo.com/pricing

Bronnen:
- https://help.jouwweb.nl/hc/nl/articles/28594314276881-E-mailadres-aanmaken
- https://help.jouwweb.nl/hc/nl/articles/28594354748689-E-mailbox-configureren-met-jouw-e-mailprogramma
- https://www.jouwweb.nl/tarieven
- https://nodemailer.com/smtp
- https://imapflow.com/docs/guides/fetching-messages/
- https://business.whatsapp.com/policy
- https://economie.fgov.be/nl/themas/online/elektronische-handel/spam/veelgestelde-vragen-over-spam

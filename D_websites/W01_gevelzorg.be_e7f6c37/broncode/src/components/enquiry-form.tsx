'use client';
import Link from 'next/link';
import Script from 'next/script';
import { useEffect, useRef, useState } from 'react';
import { Arrow } from './ui';
import {
  buildingTypes,
  requesterTypes,
  timings,
  validateEnquiry,
  validateAttachments,
  type Errors,
} from '@/lib/enquiry-validation';
import { track } from '@/lib/events';
import { preparePhotos } from '@/lib/photo-upload';
import { site } from '@/lib/config';
declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, options: Record<string, unknown>) => string;
      reset: (id?: string) => void;
      remove: (id: string) => void;
    };
  }
}
export function EnquiryForm({
  extended,
  ready,
  serviceOptions,
  selected,
  compact = false,
  testing = false,
}: {
  extended: boolean;
  ready: boolean;
  serviceOptions: { value: string; label: string }[];
  selected: string;
  compact?: boolean;
  testing?: boolean;
}) {
  const mode = extended ? 'extended' : 'simple';
  const useTurnstile = process.env.NEXT_PUBLIC_BOT_PROTECTION !== 'botid-basic';
  const [currentService, setCurrentService] = useState(selected);
  const [photos, setPhotos] = useState<File[]>([]);
  const [preparing, setPreparing] = useState(false);
  const inFlight = useRef(false);
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState('');
  const [success, setSuccess] = useState(false);
  const [busy, setBusy] = useState(false);
  const [token, setToken] = useState('');
  const [scriptReady, setScriptReady] = useState(false);
  const summary = useRef<HTMLDivElement>(null);
  const started = useRef(false);
  const captcha = useRef<HTMLDivElement>(null);
  const widget = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (ready)
      fetch('/api/aanvraag/token')
        .then((r) => r.json())
        .then((v) => setToken(v.token || ''))
        .catch(() => setStatus('De beveiligde sessie kon niet starten. Herlaad de pagina.'));
  }, [ready]);
  useEffect(() => {
    if (scriptReady && captcha.current && window.turnstile) {
      widget.current = window.turnstile.render(captcha.current, {
        sitekey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
        action: 'enquiry',
      });
      return () => {
        if (widget.current) window.turnstile?.remove(widget.current);
      };
    }
  }, [scriptReady]);
  useEffect(() => {
    if (status) summary.current?.focus();
  }, [status]);
  const hint = (name: string) => (errors[name] ? `${name}-error` : undefined);
  const error = (name: string) =>
    errors[name] && (
      <span id={`${name}-error`} className="field-error">
        {errors[name]}
      </span>
    );
  const field = (
    name: string,
    label: string,
    options: {
      required?: boolean;
      type?: string;
      autoComplete?: string;
      max?: number;
      wide?: boolean;
      help?: string;
    } = {},
  ) => (
    <div className={`field${options.wide ? ' field-wide' : ''}`}>
      <label htmlFor={name}>
        {label}
        {options.required ? ' *' : ''}
      </label>
      <input
        id={name}
        name={name}
        type={options.type || 'text'}
        required={options.required}
        autoComplete={options.autoComplete}
        maxLength={options.max || 200}
        aria-invalid={!!errors[name]}
        aria-describedby={hint(name)}
      />
      {options.help && <small>{options.help}</small>}
      {error(name)}
    </div>
  );
  const select = (name: string, label: string, items: string[]) => (
    <div className="field">
      <label htmlFor={name}>{label} *</label>
      <select
        id={name}
        name={name}
        required
        defaultValue=""
        aria-invalid={!!errors[name]}
        aria-describedby={hint(name)}
      >
        <option value="" disabled>
          Maak een keuze
        </option>
        {items.map((i) => (
          <option key={i}>{i}</option>
        ))}
      </select>
      {error(name)}
    </div>
  );
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || busy || success || preparing) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    data.delete('photos');
    photos.forEach((photo) => data.append('photos', photo));
    data.set('landingPath', window.location.pathname);
    const validation = validateEnquiry(
      data,
      serviceOptions.map((option) => option.value),
    );
    const files = data.getAll('photos').filter((f): f is File => f instanceof File && f.size > 0);
    const documents = data
      .getAll('documents')
      .filter((f): f is File => f instanceof File && f.size > 0);
    const photoError = validateAttachments(files, documents);
    if (photoError) validation.errors.photos = photoError;
    setErrors(validation.errors);
    if (Object.keys(validation.errors).length) {
      setStatus('Controleer de aangeduide velden.');
      return;
    }
    if (!ready) {
      setStatus(
        'Verzending is nog niet beschikbaar. Uw gegevens en foto’s zijn niet verstuurd of opgeslagen.',
      );
      return;
    }
    inFlight.current = true;
    setBusy(true);
    setStatus('');
    data.set('form_token', token);
    try {
      const response = await fetch('/api/aanvraag', { method: 'POST', body: data });
      const result = await response.json();
      setSuccess(result.ok === true);
      setStatus(result.message || 'De aanvraag kon niet verwerkt worden.');
      setErrors(result.errors || {});
      if (response.ok && result.ok === true) {
        if (!result.duplicate && typeof result.id === 'string' && result.id.length > 0)
          track('aanvraag_ontvangen', mode, currentService, testing || result.test === true, result.id);
        form.reset();
        setPhotos([]);
      } else if (widget.current) window.turnstile?.reset(widget.current);
      if (response.status === 400) {
        const session = await fetch('/api/aanvraag/token')
          .then((r) => r.json())
          .catch(() => null);
        if (session?.token) setToken(session.token);
      }
    } catch {
      setStatus(
        'De ontvangst kon niet worden bevestigd. Uw ingevulde gegevens blijven staan; probeer later opnieuw.',
      );
      if (widget.current) window.turnstile?.reset(widget.current);
    } finally {
      setBusy(false);
      inFlight.current = false;
    }
  }
  return (
    <>
      {!compact && (
        <nav className="form-switch" aria-label="Type aanvraag">
          <Link
            href={
              '/offerte' + (currentService ? '?dienst=' + encodeURIComponent(currentService) : '')
            }
            aria-current={!extended ? 'page' : undefined}
          >
            Eenvoudige aanvraag
          </Link>
          <Link
            href={
              '/offerte/uitgebreid' +
              (currentService ? '?dienst=' + encodeURIComponent(currentService) : '')
            }
            aria-current={extended ? 'page' : undefined}
          >
            Uitgebreide aanvraag
          </Link>
        </nav>
      )}
      {testing && (
        <div className="notice test-notice">
          <strong>Afgeschermde functietest.</strong> Gebruik een verzonnen project en
          info@gevelzorg.be als testmailadres. Testaanvragen en bijlagen worden privé opgeslagen en
          automatisch verwijderd na de testbewaarperiode. Mailbezorging wordt afzonderlijk
          bevestigd.
        </div>
      )}
      {!ready && (
        <>
          <div className="notice">
            <strong>Verzending is nog niet beschikbaar.</strong>De veilige ontvangst wordt nog
            ingericht. Er worden geen aanvragen of foto’s opgeslagen. Deel hier voorlopig geen
            persoonsgegevens. U kunt de velden en werking bekijken.
          </div>
          <a className="mail-alternative" href={'mailto:' + site.email}>
            Mail uw project naar {site.email} <Arrow />
          </a>
        </>
      )}
      <p className="form-intro">
        Velden met * zijn nodig voor de eerste beoordeling. Uw telefoonnummer is optioneel; we
        kunnen u ook via email opvolgen. Een aanvraag is geen bindende offerte.
      </p>
      <form
        noValidate
        onSubmit={submit}
        onFocus={() => {
          if (!started.current) {
            track('offerte_start', mode, currentService, testing);
            started.current = true;
          }
        }}
        aria-label={
          compact
            ? 'Korte offerteaanvraag op deze dienst'
            : extended
              ? 'Uitgebreide offerteaanvraag'
              : 'Eenvoudige offerteaanvraag'
        }
      >
        <input type="hidden" name="mode" value={mode} />
        <div className="honeypot" aria-hidden="true">
          <label htmlFor="company_website">Website</label>
          <input id="company_website" name="company_website" tabIndex={-1} autoComplete="off" />
        </div>
        <div className="form-grid">
          {field('name', 'Naam', { required: true, autoComplete: 'name', max: 120 })}
          {field('email', 'Mailadres', {
            required: true,
            type: 'email',
            autoComplete: 'email',
            max: 254,
          })}
          {field('phone', 'Telefoonnummer (optioneel)', {
            type: 'tel',
            autoComplete: 'tel',
            max: 40,
            help: 'Vul alleen in als u telefonisch bereikbaar wilt zijn.',
          })}
          {field('location', extended ? 'Projectadres en gemeente' : 'Postcode of gemeente', {
            required: true,
            max: 300,
            autoComplete: extended ? 'street-address' : 'postal-code',
          })}
          <div className="field field-wide">
            <label htmlFor="service">Gewenste dienst *</label>
            <select
              id="service"
              name="service"
              required
              defaultValue={serviceOptions.some((s) => s.value === selected) ? selected : ''}
              onChange={(event) => setCurrentService(event.target.value)}
              aria-invalid={!!errors.service}
              aria-describedby={hint('service')}
            >
              <option value="" disabled>
                Kies een dienst
              </option>
              {serviceOptions.map((s) => (
                <option value={s.value} key={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
            {error('service')}
          </div>
          {extended && (
            <>
              {select('requester', 'Type opdrachtgever', requesterTypes)}
              {select('building', 'Type gebouw', buildingTypes)}
              {field('extent', 'Indicatieve omvang (optioneel)', {
                max: 100,
                help: 'Bijvoorbeeld een geschatte oppervlakte of voeglengte.',
              })}
              {select('timing', 'Gewenste timing', timings)}
            </>
          )}
          <div className="field field-wide">
            <label htmlFor="message">
              {extended ? 'Gewenste werkzaamheden' : 'Korte toelichting'} *
            </label>
            <textarea
              id="message"
              name="message"
              rows={compact ? 3 : 5}
              required
              minLength={10}
              maxLength={4000}
              aria-invalid={!!errors.message}
              aria-describedby={hint('message')}
            />
            {error('message')}
          </div>
          {extended && (
            <>
              <div className="field field-wide">
                <label htmlFor="access">
                  Aanvullende opmerkingen en bereikbaarheid (optioneel)
                </label>
                <textarea
                  id="access"
                  name="access"
                  rows={3}
                  maxLength={1000}
                  aria-invalid={!!errors.access}
                  aria-describedby={hint('access')}
                />
                {error('access')}
              </div>
              <div className="field field-wide">
                <label htmlFor="documents">Projectdocument (optioneel)</label>
                <input
                  id="documents"
                  name="documents"
                  type="file"
                  accept="application/pdf"
                  disabled={!ready}
                  aria-invalid={!!errors.documents}
                  aria-describedby={`documents-help${errors.documents ? ' documents-error' : ''}`}
                />
                <small id="documents-help">
                  Eén PDF van maximaal 1 MB. Voeg alleen relevante projectinformatie toe. Documenten
                  blijven privé en worden afzonderlijk gecontroleerd. Alle bijlagen samen: maximaal
                  4 MB.{!ready && ' Upload is voorlopig uitgeschakeld.'}
                </small>
                {error('documents')}
              </div>
            </>
          )}
          <div className="field field-wide">
            <label htmlFor="photos">Projectfoto’s (optioneel)</label>
            <input
              id="photos"
              name="photos"
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              aria-invalid={!!errors.photos}
              aria-describedby={`photos-help${errors.photos ? ' photos-error' : ''}`}
              disabled={!ready}
              onChange={async (event) => {
                const input = event.currentTarget;
                setPreparing(true);
                setErrors((previous) => ({ ...previous, photos: '' }));
                try {
                  setPhotos(await preparePhotos(Array.from(input.files || [])));
                } catch (error) {
                  setPhotos([]);
                  input.value = '';
                  setErrors((previous) => ({
                    ...previous,
                    photos:
                      error instanceof Error
                        ? error.message
                        : 'Deze foto kon niet verwerkt worden.',
                  }));
                } finally {
                  setPreparing(false);
                }
              }}
            />
            <small id="photos-help">
              Maximaal 4 foto’s van elk 1 MB na verkleining: JPG, PNG of WebP. Grotere foto’s tot 20
              MB worden op uw apparaat verkleind. Vermijd personen, nummerplaten en documenten.
              Foto’s worden privé opgeslagen en beeldmetadata wordt verwijderd.
              {!ready && ' Upload is uitgeschakeld zolang veilige ontvangst niet is ingericht.'}
            </small>
            {error('photos')}
            {preparing && <small role="status">Foto’s op uw apparaat verkleinen…</small>}
            {photos.length > 0 && (
              <small role="status">{photos.length} foto’s klaar om mee te sturen.</small>
            )}
          </div>
        </div>
        <label className="form-check" htmlFor="privacy">
          <input
            id="privacy"
            name="privacy"
            type="checkbox"
            required
            aria-invalid={!!errors.privacy}
            aria-describedby={hint('privacy')}
          />
          <span>
            Ik heb de <Link href="/privacy">privacyverklaring</Link> gelezen. GevelZorg gebruikt
            mijn gegevens om deze aanvraag te beoordelen en op te volgen. Er is geen
            marketinginschrijving.
          </span>
        </label>
        {error('privacy')}
        {ready && useTurnstile && (
          <>
            <Script
              src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
              strategy="afterInteractive"
              onReady={() => setScriptReady(true)}
            />
            <div ref={captcha} />
            {error('captcha')}
          </>
        )}
        {status && (
          <div
            ref={summary}
            tabIndex={-1}
            className={`form-status${success ? ' success' : ''}`}
            role={success ? 'status' : 'alert'}
          >
            <strong>{status}</strong>
            {Object.keys(errors).length > 0 && (
              <ul>
                {Object.entries(errors).map(([name, msg]) => (
                  <li key={name}>
                    <a href={`#${name}`}>{msg}</a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        <button
          className="button form-submit"
          type="submit"
          disabled={busy || success || preparing || (ready && !token)}
        >
          {busy
            ? 'Aanvraag verwerken…'
            : success
              ? 'Aanvraag ontvangen'
              : ready
                ? testing
                  ? 'Verstuur testaanvraag'
                  : 'Verstuur uw aanvraag'
                : 'Controleer het voorbeeld'}
          <Arrow />
        </button>
        <p className="subtle" style={{ marginTop: 16 }}>
          Geen automatische prijsberekening. Uw vraag wordt eerst inhoudelijk beoordeeld.
        </p>
      </form>
      {compact && (
        <Link
          className="text-link compact-extended"
          href={
            '/offerte/uitgebreid' +
            (currentService ? '?dienst=' + encodeURIComponent(currentService) : '')
          }
        >
          Liever meer projectinformatie delen? <Arrow />
        </Link>
      )}
    </>
  );
}

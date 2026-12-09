'use client';
import { safeMeasurement, type MetricEvent } from './measurement';
export function track(
  event: 'offerte_start' | 'aanvraag_ontvangen' | MetricEvent,
  mode: 'simple' | 'extended' = 'simple',
  service = '',
  testing = false,
  reference = '',
) {
  const metric =
    event === 'offerte_start'
      ? 'form_start'
      : event === 'aanvraag_ontvangen'
        ? testing
          ? 'test_enquiry_received'
          : 'generate_lead'
        : event;
  let landing = window.location.pathname;
  try {
    landing = sessionStorage.getItem('gz:landing') || landing;
  } catch {
    /* Lokale opslag is optioneel. */
  }
  window.dispatchEvent(
    new CustomEvent('gevelzorg:event', {
      detail: {
        ...safeMeasurement(metric, service, window.location.pathname, landing),
        mode,
        ...(metric === 'generate_lead' && /^[A-Za-z0-9_-]{1,64}$/.test(reference) ? { reference } : {}),
      },
    }),
  );
}

'use client';
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <section className="wrap error-page">
      <p className="eyebrow">Er ging iets mis</p>
      <h1>
        De pagina kon
        <br />
        niet laden.
      </h1>
      <p>
        Probeer opnieuw. Een aanvraag is pas ontvangen nadat het formulier dat expliciet bevestigt.
      </p>
      <button className="button" onClick={reset}>
        Opnieuw proberen
      </button>
    </section>
  );
}

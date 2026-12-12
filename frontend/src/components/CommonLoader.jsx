export default function CommonLoader({ label }) {
  if (label) {
    return <div role="status" className="vastra-section">{label}</div>;
  }

  return (
    <div role="status" className="vastra-splash" aria-label="Loading Vastra">
      <span aria-hidden="true">VASTRA</span>
    </div>
  );
}

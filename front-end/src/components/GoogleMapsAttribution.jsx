import "./GoogleMapsAttribution.css";

export default function GoogleMapsAttribution({ attributions = [] }) {
  return (
    <div className="google-maps-attribution">
      <img src="/google-maps-attribution.png" width="98" height="18" alt="Google Maps" />
      {attributions.map(({ provider, providerUri }) =>
        /^https?:\/\//i.test(providerUri) ? (
          <a key={provider} href={providerUri}>{provider}</a>
        ) : (
          <span key={provider}>{provider}</span>
        ),
      )}
    </div>
  );
}

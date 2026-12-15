import "./ImageSwipe.css";

function ImageSwipe({ images, alt }) {
  if (images.length === 0) return <p>No photos yet</p>;
  return (
    <div className="swipe">
      {images.map((src, i) => (
        <img key={i} src={src} alt={alt} />
      ))}
    </div>
  );
}

export default ImageSwipe;
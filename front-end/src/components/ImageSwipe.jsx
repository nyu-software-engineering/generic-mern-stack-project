import { useRef, useState } from "react";
import "./ImageSwipe.css";

function ImageSwipe({ images, alt }) {
  const trackRef = useRef(null);
  const [currentPhoto, setCurrentPhoto] = useState(0);

  if (images.length === 0) return <p>No photos yet</p>;

  function move(direction) {
    const track = trackRef.current;
    track.scrollBy({ left: direction * track.clientWidth, behavior: "smooth" });
  }

  function handleScroll() {
    const track = trackRef.current;
    setCurrentPhoto(Math.round(track.scrollLeft / track.clientWidth));
  }
  const isFirstPhoto = (currentPhoto === 0);
  const isLastPhoto = (currentPhoto >= images.length - 1);

  return (
    <div className="swipe-wrapper">
      <div className="swipe" ref={trackRef} onScroll={handleScroll}>
        {images.map((src, i) => (
          <img key={i} src={src} alt={alt} />
        ))}
      </div>
      {!isFirstPhoto && (
        <button className="swipe-previous" onClick={() => move(-1)}>{'<'}</button>
      )}
      {!isLastPhoto && (
        <button className="swipe-next" onClick={() => move(1)}>{'>'}</button>
      )}
    </div>
  );
}

export default ImageSwipe;
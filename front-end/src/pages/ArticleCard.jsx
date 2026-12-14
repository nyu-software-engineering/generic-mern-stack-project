import { Link } from "react-router-dom";
import FavoriteButton from "./Favorite_Button";

const ArticleCard = (props) => {
  const imgSrc = props.details.thumbnailUrl;

  return (
    <article className="mb-4 border border-gray-300 rounded-lg p-3 text-left">
      <div className="flex gap-4 items-start">
        <Link
          to={`/articles/${props.details.id}`}
          state={{ article: props.details }}
          className="flex gap-4 items-center min-w-0 flex-1"
        >
          {imgSrc ? (
            <img
              className="article-image-background w-24 h-24 shrink-0 rounded-lg object-cover"
              alt=""
              src={imgSrc}
            />
          ) : (
            <div className="w-24 h-24 shrink-0 rounded-lg bg-gray-100 flex items-center justify-center text-gray-500 text-sm">
              arXiv
            </div>
          )}
          <div className="details min-w-0 flex-1">
            <p className="text-sm text-gray-500">
              {props.details.topic} | {props.details.publication}
            </p>
            <h2 className="font-bold">{props.details.title}</h2>
            <p className="mt-2 text-sm text-gray-600 line-clamp-3">
              {props.details.abstract}
            </p>
          </div>
        </Link>
        <FavoriteButton
          isFavorite={props.isFavorite}
          onToggle={() => props.onToggleFavorite(props.details.id)}
        />
      </div>
    </article>
  );
};

export default ArticleCard;

import { Link } from "react-router-dom";
import FavoriteButton from "./Favorite_Button";

const ArticleCard = (props) => {
  const imgSrc = props.details.thumbnailUrl;

  return (
    <article className="border-b border-[var(--border)] py-6 text-left">
      <div className="flex items-start gap-4">
        <Link
          to={`/articles/${props.details.id}`}
          state={{ article: props.details }}
          className="group flex min-w-0 flex-1 items-start gap-5"
        >
          {/* Article information */}
          <div className="min-w-0 flex-1">
            <p className="!mb-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--accent)]">
              {props.details.topic} · {props.details.publication}
            </p>

            <h2 className="!mb-2 !text-2xl leading-tight tracking-tight group-hover:text-[var(--accent)]">
              {props.details.title}
            </h2>

            <p className="line-clamp-3 text-sm leading-relaxed text-[var(--text)]">
              {props.details.abstract}
            </p>
          </div>

          {/* Article figure */}
          {imgSrc ? (
            <img
              className="h-28 w-32 shrink-0 border border-[var(--border)] bg-white object-contain p-2"
              alt=""
              src={imgSrc}
            />
          ) : (
            <div className="flex h-28 w-32 shrink-0 items-center justify-center border border-[var(--border)] bg-[var(--surface-secondary)] font-serif text-sm italic text-[var(--text)]">
              arXiv
            </div>
          )}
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

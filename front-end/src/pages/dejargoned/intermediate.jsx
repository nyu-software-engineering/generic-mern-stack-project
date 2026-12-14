import { useEffect, useState } from "react";
import axios from "axios";
import { Link, useNavigate, useParams } from "react-router-dom";
import BackButton from '../Back_Button';
import { getArticle, invalidateArticle } from "../../services/articleCache";
import useFavorites from "../../hooks/useFavorites";
import FavoriteButton from "../Favorite_Button";

export default function Intermediate() {
    const navigate = useNavigate();
    const { id } = useParams();
    const [article, setArticle] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [requestSubmitted, setRequestSubmitted] = useState(false);
    const [requestError, setRequestError] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const { favoriteIds, toggle } = useFavorites();

    const submitDejargonRequest = async () => {
        setSubmitting(true);
        setRequestError(null);
        try {
            await axios.post(`/api/dejargon/${encodeURIComponent(id)}`);
            invalidateArticle(id);
            setArticle(await getArticle(id));
            setRequestSubmitted(true);
        } catch (requestError) {
            console.error("Unable to submit dejargon request:", requestError);
            setRequestError("Unable to de-jargon this article. Please try again.");
        } finally {
            setSubmitting(false);
        }
    };

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setError(null);
        setArticle(null);

        getArticle(id)
            .then((articleData) => {
                if (!cancelled) {
                    setArticle(articleData);
                }
            })
            .catch((requestError) => {
                if (!cancelled) {
                    setError(
                        requestError.response?.status === 404
                            ? "Article not found."
                            : "Unable to load article."
                    );
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setLoading(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [id]);

    if (loading) {
        return <p role="status" aria-live="polite">Loading Article...</p>;
    }
    if (error || !article) {
        return <p>{error ?? "Unable to load article."}</p>;
    }

    const isDejargoned = article.dejargoned?.isDejargoned;
    const dj = article.dejargoned?.intermediate;
    const jargonWords = article.dejargoned?.jargonWords ?? [];
    const dejargonWords = article.dejargoned?.dejargonWords ?? [];

    return(
        <div className="min-h-screen bg-white">
            <header className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
            <h2 className="text-xl font-bold text-purple-600">
                <Link to="/mainpage">Jargonot</Link>
            </h2>
            <a
            className="font-semibold text-purple-600 hover:underline"
            href="/dashboard"
            >
            My Dashboard
            </a>
            </header>
            <section className="mt-2 mx-4 flex justify-start">
                <BackButton />
            </section>

            <main className="mx-auto w-full max-w-4xl px-6 py-10">
                <div className="flex-1 mb-4 grid grid-cols-2">
                    <button
                        type="button"
                        aria-label="View original article"
                        onClick = {() => navigate(`/articles/${article.id}/`,
                        { state: { article } }
                    )}
                        className="bg-purple-600 text-white py-3 font-semibold hover:bg-purple-700">
                        Original
                    </button>
                    <div className="bg-gray-600 text-white py-3 font-semibold">
                        De-Jargoned
                    </div>
                </div>

                <div className="m-4">
                    <p className = "text-lg text-zinc-600 text-left font-semibold uppercase">
                        { article.topic} | { article.publication }
                    </p>
                </div>
                
                <div className="mb-2">
                    <div className="flex items-start justify-between gap-4">
                        <p className = "mb-2 text-3xl text-left font-bold">
                            { article.title }
                        </p>
                        <FavoriteButton
                            isFavorite={favoriteIds.has(String(article.id))}
                            onToggle={() => toggle(article.id)}
                        />
                    </div>
                </div>

                {isDejargoned && (
                <div className="m-4 flex items-center gap-4">
                    <p className="text-md font-medium whitespace-nowrap">
                        Explanation Level
                    </p>

                    <div className="grid flex-1 grid-cols-3">
                        <div className="px-5"></div>
                        <button
                            type="button"
                            aria-label="View beginner explanation"
                            onClick = {() => navigate(`/articles/${article.id}/dejargoned/b`,
                            { state: { article } }
                        )}
                            className="bg-purple-600 text-white px-5 font-semibold hover:bg-purple-700">
                            Beginner
                        </button>
                        <div className="bg-gray-600 text-white px-5 font-semibold">
                            Intermediate
                        </div>
                    </div>
                </div>
                )}

                {isDejargoned ? (
                <section className = "gap-4 m-4 text-black">
                    <div className = "text-left p-2 border border-gray-300 ">
                        <p className = "text-2xl font-bold m-6">
                            1. What happened?
                        </p>
                        <p className = "text-base font-normal m-2">
                            { dj.whatHappened }
                        </p>
                    </div>
                    <div className = "text-left p-2 border border-gray-300">
                        <p className = "text-2xl font-bold m-6">
                            2. Why does it matter?
                        </p>
                        <p className = "text-base font-normal m-2">
                            { dj.whyItMatters }
                        </p>
                    </div>
                    <div className = "text-left p-2 border border-gray-300">
                        <p className = "text-2xl font-bold m-6">
                            3. What terms should I know? 
                        </p>
                        <div className = "text-base font-normal m-2">
                        <div className="space-y-3">
                            {jargonWords.map((term, index) => (
                                <div key={`${term}-${index}`} className="border border-black p-3">
                                    <h3 className="text-sm font-bold">{term}</h3>
                                    <p className="mt-1 text-sm">{dejargonWords[index]}</p>
                                </div>
                            ))}
                        </div>
                        </div>
                    </div>
                    <div className = "text-left p-2 border border-gray-300">
                        <p className = "text-2xl font-bold m-6">
                            4. Go Deeper
                        </p>
                        <p className = "text-base font-normal m-2">
                            { dj.goDeeper }
                        </p>
                    </div>
                </section>
                ) : (
                    <div className="m-4 text-center">
                        <button
                            type="button"
                            aria-label={submitting ? "Submitting de-jargon request" : requestSubmitted ? "De-jargon request submitted" : "De-jargon this article"}
                            onClick={submitDejargonRequest}
                            disabled={submitting || requestSubmitted}
                            className={`${requestSubmitted || submitting ? "bg-gray-600" : "bg-purple-600 hover:bg-purple-700"} px-5 py-3 font-semibold text-white disabled:cursor-not-allowed`}
                        >
                            {submitting && (
                                <span
                                    aria-hidden="true"
                                    className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent align-[-0.125em]"
                                />
                            )}
                            {submitting
                                ? "De-jargoning..."
                                : requestSubmitted
                                  ? "Request submitted"
                                  : "De-jargon this article"}
                        </button>
                        {requestError && (
                            <p role="alert" className="mt-3 text-red-600">
                                {requestError}
                            </p>
                        )}
                    </div>
                )}
            </main>
        </div>
    )
}

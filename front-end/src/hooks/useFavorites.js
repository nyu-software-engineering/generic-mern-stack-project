import { useState, useEffect, useCallback } from "react";
import axios from "axios";

const authConfig = () => {
  const token = localStorage.getItem("token");
  return token ? { headers: { Authorization: `Bearer ${token}` } } : {};
};

// Keep favorite status in memory while navigating between article views.
let cachedFavoriteIds = null;
let favoritesRequest = null;
const favoriteListeners = new Set();

const publishFavoriteIds = (ids) => {
  cachedFavoriteIds = ids;
  favoriteListeners.forEach((listener) => listener(new Set(ids)));
};

export default function useFavorites() {
  const [favoriteIds, setFavoriteIds] = useState(
    () => new Set(cachedFavoriteIds ?? [])
  );
  const [loading, setLoading] = useState(cachedFavoriteIds === null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    const updateFavoriteIds = (ids) => {
      if (active) {
        setFavoriteIds(ids);
        setLoading(false);
      }
    };
    favoriteListeners.add(updateFavoriteIds);

    if (cachedFavoriteIds !== null) {
      updateFavoriteIds(new Set(cachedFavoriteIds));
    } else {
      favoritesRequest ??= axios
        .get("/api/favorites", authConfig())
        .then((res) => {
          publishFavoriteIds(
            new Set(res.data.data.map((article) => String(article.id ?? article._id)))
          );
        })
        .catch((err) => {
          if (active) setError(err.message);
          favoriteListeners.forEach((listener) =>
            listener(new Set(cachedFavoriteIds ?? []))
          );
        })
        .finally(() => {
          favoritesRequest = null;
          if (active) setLoading(false);
        });
    }

    return () => {
      active = false;
      favoriteListeners.delete(updateFavoriteIds);
    };
  }, []);

  const toggle = useCallback(async (articleId) => {
    setError(null);
    const id = String(articleId);
    const previousIds = new Set(cachedFavoriteIds ?? favoriteIds);
    const wasFavorite = previousIds.has(id);
    const nextIds = new Set(previousIds);
    wasFavorite ? nextIds.delete(id) : nextIds.add(id);
    publishFavoriteIds(nextIds);

    try {
      if (wasFavorite) {
        await axios.delete(`/api/favorites/${id}`, authConfig());
      } else {
        await axios.post(`/api/favorites/${id}`, null, authConfig());
      }
    } catch (err) {
      publishFavoriteIds(previousIds);
      setError(err.message);
    }
  }, [favoriteIds]);

  return { favoriteIds, loading, error, toggle };
}

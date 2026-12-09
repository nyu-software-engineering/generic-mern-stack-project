import { useState, useEffect, useCallback } from "react";
import axios from "axios";

const authConfig = () => {
  const token = localStorage.getItem("token");
  return token ? { headers: { Authorization: `Bearer ${token}` } } : {};
};

export default function useFavorites() {
  const [favoriteIds, setFavoriteIds] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    axios
      .get("/api/favorites", authConfig())
      .then((res) => {
        if (cancelled) return;
        setFavoriteIds(
          new Set(res.data.data.map((a) => String(a.id ?? a._id)))
        );
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const toggle = useCallback(
    async (articleId) => {
        setError(null);
        const id = String(articleId);
        const wasFavorite = favoriteIds.has(id);

      setFavoriteIds((prev) => {
        const next = new Set(prev);
        wasFavorite ? next.delete(id) : next.add(id);
        return next;
      });

      try {
        if (wasFavorite) {
          await axios.delete(`/api/favorites/${id}`, authConfig());
        } else {
          await axios.post(`/api/favorites/${id}`, null, authConfig());
        }
      } catch (err) {
        setFavoriteIds((prev) => {
          const next = new Set(prev);
          wasFavorite ? next.add(id) : next.delete(id);
          return next;
        });
        setError(err.message);
      }
    },
    [favoriteIds]
  );

  return { favoriteIds, loading, error, toggle };
}
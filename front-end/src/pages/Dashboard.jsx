import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import BackButton from './Back_Button';

export default function Dashboard() {
  const [userName, setUserName] = useState("");
  const navigate = useNavigate();

   useEffect(() => {
    const token = localStorage.getItem("token");

    axios
      .get("/api/users/me", { headers: { Authorization: "Bearer " + token } })
      .then((response) => {
        setUserName(response.data.username);
      })
      .catch((err) => {
        console.error(err);
      });
  }, []);

  function handleLogout() {
    axios.post("/api/logout").catch((err) => {
      console.error(err);
    });
    localStorage.removeItem("user");
    localStorage.removeItem("token");
    navigate("/login");
  }

  const cards = [
    {
      title: "Home",
      description: "Go back to Home",
      linkText: "Return Home",
      href: "/mainpage",
    },
    {
      title: "My Favorites",
      description: "View your saved papers",
      linkText: "View Favorites",
      href: "/favorites",
    },
    {
      title: "Browse Papers",
      description: "Explore papers in the catalog",
      linkText: "View papers",
      href: "/articles",
    },
    {
      title: "Settings",
      description: "Manage your account preferences",
      linkText: "View preferences",
      href: "/settings",
    },
  ];

  return (
    <div className="min-h-screen bg-white">
      <header className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
        <h2 className="text-xl font-bold text-purple-600">
          <Link to="/mainpage">Jargonot</Link>
        </h2>
        <button
          type="button"
          onClick={handleLogout}
          className="cursor-pointer font-semibold text-purple-600 hover:underline"
        >
          Log Out
        </button>
      </header>
      <section className="mt-2 mx-4 flex justify-start">
        <BackButton />
      </section>

      <main className="mx-auto w-full max-w-4xl px-6 py-10">
        <section className="mb-8">
          <h1 className="mb-1 text-3xl font-bold">My Dashboard</h1>
          <p className="text-gray-600">Welcome back, {userName}!</p>
        </section>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((card) => (
            <article
              key={card.title}
              className="rounded-lg border border-gray-200 p-6"
            >
              <h3 className="mb-2 text-lg font-bold">{card.title}</h3>
              <p className="mb-4 text-gray-600">{card.description}</p>
              <a
                className="font-semibold text-purple-600 hover:underline"
                href={card.href}
              >
                {card.linkText}
              </a>
            </article>
          ))}
        </section>
      </main>
    </div>
  );
}

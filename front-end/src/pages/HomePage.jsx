import { useState } from "react";
import EditBooking from "./EditBooking";
import { useSaved } from "../shared_content/SavedContent";
import "./Home&ResultsPage.css";
import { HotelSearchResults } from "./ResultsPage";
import { useCurBookings } from "../shared_content/SavedCurrentBookings";
import BookingCard from "../components/BookingCard";

function HomePage() {
  const { curBookings, loading, error, deleteBooking, archiveBooking, updateBooking } =
    useCurBookings();
  const [currentView, setCurrentView] = useState("noEdit");
  const [activeItemEdit, setActiveItemEdit] = useState(null);
  const [searchText, setSearchText] = useState(""); //this one is for search feature
  const [search, setSearch] = useState({ query: "", requestId: 0 });
  const { toggleSaved, isSaved } = useSaved();

  function handleSearch(event) {
    event.preventDefault();
    setSearch(({ requestId }) => ({ query: searchText.trim(), requestId: requestId + 1 }));
  }
  // this makes the page to stay at home after using search


  const handleEdit = (item) => {
    setCurrentView("edit");
    setActiveItemEdit(item);
  };

  const handleGoBack = () => {
    setCurrentView("noEdit");
    setActiveItemEdit(null);
  };

  const handleSave = async (id, newDescription, newCheckIn, newCheckOut, newCheckInTime, newCheckOutTime) => {
    try {
      await updateBooking(id, newDescription, newCheckIn, newCheckOut, newCheckInTime, newCheckOutTime);
      handleGoBack();
    } catch (err) {
      console.error(err.message);
    }
  };

  {
    /*modify for data base later*/
  }
  const handleDelete = async (id) => {
    try {
      await deleteBooking(id);
      handleGoBack();
    } catch (err) {
      console.error(err.message);
    }
  };

  const handleToggleSaved = async (item) => {
    try {
      await toggleSaved({
        id: item.id,
        name: item.name,
        location: item.location,
        description: item.description,
      });
    } catch (err) {
      console.error(err.message);
    } 
  };

  return currentView === "noEdit" ? (
    <main className="homepage home-with-search">
      <header className="home-header">
        <img src="https://picsum.photos/340/180" className="logo" />
      </header>
      <form className="home-search" onSubmit={handleSearch}>
      <label className="home-search-label" htmlFor="home-search-input">
        Search
      </label>

      <input
        id="home-search-input"
        className="home-search-input"
        type="search"
        placeholder="Hotel name or location"
        value={searchText}
        onChange={(event) => setSearchText(event.target.value)}
      />

      <button className="home-search-button" type="submit">
        Search
      </button>
    </form>

      {search.query && (
        <>
          <button
            type="button"
            className="home-search-button"
            onClick={() => {
              setSearchText("");
              setSearch({ query: "", requestId: 0 });
            }}
          >
            ← Back
          </button>
          <HotelSearchResults key={search.requestId} query={search.query} />
        </>
      )}




      <div id="home-page-current-bookings">
        {loading ? (
          <p>Loading...</p>
        ) : error ? (
          <p>Couldn't load bookings: {error}</p>
        ) : curBookings.length === 0 ? (
          <p>You dont have any current bookings yet!</p>
        ) : (
          <>
            <p>Current Bookings</p>
            {curBookings.map((item) => (
              <BookingCard
                key={item.id}
                checkIn={item.checkIn}
                checkOut={item.checkOut}
                checkInTime={item.checkInTime}
                checkOutTime={item.checkOutTime}
                name={item.name}
                location={item.location}
                description={item.description}
                Edit={() => handleEdit(item)}
              />
            ))}
          </>
        )}
      </div>
    </main>
  ) : (
    <EditBooking
      checkIn={activeItemEdit.checkIn}
      checkOut={activeItemEdit.checkOut}
      checkInTime={activeItemEdit.checkInTime}
      checkOutTime={activeItemEdit.checkOutTime}
      id={activeItemEdit.id}
      name={activeItemEdit.name}
      location={activeItemEdit.location}
      description={activeItemEdit.description}
      goBack={handleGoBack}
      onSave={handleSave}
      onDelete={handleDelete}
      onArchive={async () => {
        await archiveBooking(activeItemEdit.id);
        handleGoBack();
      }}
      onToggleSaved={() => handleToggleSaved(activeItemEdit)}
      isSaved={isSaved(activeItemEdit.id)}
    />
  );
}

export default HomePage;

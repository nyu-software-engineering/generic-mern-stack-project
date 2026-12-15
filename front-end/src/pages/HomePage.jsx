import { useState } from "react";
import EditBooking from "./EditBooking";
import { useSaved } from "../shared_content/SavedContent";
import "./Home&ResultsPage.css";
import { HotelSearchResults } from "./ResultsPage";
import { useCurBookings } from "../shared_content/SavedCurrentBookings";
import BookingCard from "../components/BookingCard";

function HomePage() {
  const {
    curBookings,
    loading,
    error,
    deleteBooking,
    archiveBooking,
    updateBooking,
  } = useCurBookings();
  const [currentView, setCurrentView] = useState("noEdit");
  const [activeItemEdit, setActiveItemEdit] = useState(null);
  const [searchText, setSearchText] = useState(""); //this one is for search feature
  const [search, setSearch] = useState({ query: "", requestId: 0 });
  const { toggleSaved, isSaved } = useSaved();

  const sortedBookings = [...curBookings].sort((a, b) => {
    if (!a.checkIn) return b.checkIn ? 1 : 0;
    if (!b.checkIn) return -1;
    return a.checkIn.localeCompare(b.checkIn);
  });

  function handleSearch(event) {
    event.preventDefault();
    setSearch(({ requestId }) => ({
      query: searchText.trim(),
      requestId: requestId + 1,
    }));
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

  const handleSave = async (
    id,
    newDescription,
    newCheckIn,
    newCheckOut,
    newCheckInTime,
    newCheckOutTime,
    newConfirmation,
    newPrice,
    newRoom,
  ) => {
    try {
      await updateBooking(
        id,
        newDescription,
        newCheckIn,
        newCheckOut,
        newCheckInTime,
        newCheckOutTime,
        newConfirmation,
        newPrice,
        newRoom,
      );
      return true;
    } catch (err) {
      console.error(err.message);
      return false;
    }
  };

  {
    /*modify for data base later*/
  }
  const handleDelete = async (id) => {
    if (!window.confirm("Delete this booking?")) return;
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
        <div className="home-search-area">
          <form className="home-search" onSubmit={handleSearch}>
            <label
              className="home-search-label"
              htmlFor="home-search-input"
            ></label>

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
          <p className="home-search-hint">
            Search by a hotel's location (e.g. state, city, country), its name,
            its address, or a combination of the previous.
          </p>
        </div>
      </header>

      {search.query && (
        <>
          <button
            type="button"
            className="back-button"
            onClick={() => {
              setSearchText("");
              setSearch({ query: "", requestId: 0 });
            }}
          >
            Back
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
            <h2>Current Bookings</h2>
            {sortedBookings.map((item) => (
              <BookingCard
                key={item.id}
                checkIn={item.checkIn}
                checkOut={item.checkOut}
                checkInTime={item.checkInTime}
                checkOutTime={item.checkOutTime}
                name={item.name}
                location={item.location}
                description={item.description}
                confirmationNumber={item.confirmationNumber}
                pricePaid={item.pricePaid}
                roomType={item.roomType}
                onClick={() => handleEdit(item)}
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
      confirmationNumber={activeItemEdit.confirmationNumber}
      pricePaid={activeItemEdit.pricePaid}
      roomType={activeItemEdit.roomType}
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

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

const curBookingContext = createContext(null);

{
  /*used to share data to children in order for different files to have access to some shared data*/
}
export function SavedCurrentBooking({ children }) {
  const [curBookings, setCurBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const sameId = (a, b) => String(a) === String(b);

  const loadBookings = useCallback(async () => {
    try {
      const res = await fetch("/api/bookings");
      if (res.status === 401) {
        setCurBookings([]);
        return;
      }
      if (!res.ok) {
        throw new Error(`Server error ${res.status}`);
      }
      const data = await res.json();
      setCurBookings(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const isBookingSaved = (id) =>
    curBookings.some((item) => sameId(item.id, id));

  const addBooking = async (hotel) => {
    const res = await fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(hotel),
    });
    if (!res.ok) throw new Error("Couldn't book hotel");
    const newBooking = await res.json();
    setCurBookings((savedList) =>
      //maybe make this re fetch after every data base update instead of updating? many pros and cons
      savedList.some((item) => sameId(item.id, newBooking.id))
        ? savedList
        : [...savedList, newBooking],
    );
  };

  const deleteBooking = async (id) => {
    const res = await fetch(`/api/bookings/${id}`, { method: "DELETE" });
    if (!res.ok) throw new Error("Couldn't delete booking");
    setCurBookings((savedList) =>
      //maybe make this re fetch after every data base update instead of updating? many pros and cons
      savedList.filter((item) => !sameId(item.id, id)),
    );
  };

  const archiveBooking = async (id) => {
    const res = await fetch(`/api/bookings/${encodeURIComponent(id)}/archive`, {
      method: "POST",
    });
    if (!res.ok) throw new Error("Couldn't archive booking");
    setCurBookings((bookings) =>
      bookings.filter((item) => !sameId(item.id, id)),
    );
  };

  const toggleBookingSaved = async (hotel) => {
    {
      /*ran when the save/book buttons in hotel details is ran*/
    }
    try {
      if (isBookingSaved(hotel.id)) {
        if (!window.confirm("Remove this booking?")) return;
        await deleteBooking(hotel.id);
      } else {
        await addBooking(hotel);
      }
    } catch (err) {
      console.error(err.message);
    }
  };

  const updateBooking = async (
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
    const res = await fetch(`/api/bookings/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        description: newDescription,
        checkIn: newCheckIn,
        checkOut: newCheckOut,
        checkInTime: newCheckInTime,
        checkOutTime: newCheckOutTime,
        confirmationNumber: newConfirmation,
        pricePaid: newPrice,
        roomType: newRoom,
      }),
    });
    if (!res.ok) throw new Error("Couldn't save booking");
    const updated = await res.json();
    setCurBookings((bookingList) =>
      //maybe make this re fetch after every data base update instead of updating?
      bookingList.map((item) => (sameId(item.id, id) ? updated : item)),
    );
  };

  return (
    <curBookingContext.Provider
      value={{
        curBookings,
        loading,
        error,
        loadBookings,
        addBooking,
        deleteBooking,
        archiveBooking,
        toggleBookingSaved,
        isBookingSaved,
        updateBooking,
      }}
    >
      {children}
    </curBookingContext.Provider>
  );
}

export function useCurBookings() {
  const context = useContext(curBookingContext);
  if (!context) throw new Error("Use in a <SavedCurrentBookings>");
  return context;
}

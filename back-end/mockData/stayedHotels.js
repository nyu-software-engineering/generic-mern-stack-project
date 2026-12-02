// mock "stays" collection: hotels users have stayed at (shown on the Profile page)
// user username links each stay to a user; the route only returns stays for the logged-in user
// hotelId must match an id in hotelList.js
const stayedHotels = [
    { id: 's1', user: 'testuser', hotelId: '28', date: '2026-10-15' }, // Waldorf Astoria DC
    { id: 's2', user: 'testuser', hotelId: '29', date: '2024-02-20' }, // Ritz Carlton Half Moon Bay
    { id: 's3', user: 'testuser', hotelId: '30', date: '2025-03-10' }, // Park Hyatt Tokyo
    // belongs to a different user, should never be returned for the mock user
    { id: 's4', user: 'user1', hotelId: '31', date: '2025-07-04' }, // The Savoy
];

export default stayedHotels;

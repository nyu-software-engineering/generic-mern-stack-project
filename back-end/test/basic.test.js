function isHotelNameValid(name) {
  return typeof name === 'string' && name.trim().length > 0;
}

function isValidDateRange(checkIn, checkOut) {
  return checkOut > checkIn;
}

describe('name validation', function () {
  let expect;

  before(async function () {
    ({ expect } = await import('chai'));
  });

  it('when hotel name is not empty, it should return true', function () {
    const result = isHotelNameValid('Grand Hotel');
    expect(result).to.equal(true);
  });

  it('when hotel name is number, it should return false', function () {
    const result = isHotelNameValid(123);
    expect(result).to.equal(false);
  });
});

describe('booking date validation', function () {
  let expect;

  before(async function () {
    ({ expect } = await import('chai'));
  });

  it('returns true when checkout is after check-in', function () {
    const result = isValidDateRange('2026-12-01', '2026-12-03');
    expect(result).to.equal(true);
  });
});

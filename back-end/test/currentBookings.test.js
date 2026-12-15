import { use, expect } from 'chai';
import { default as chaiHttp, request } from 'chai-http';
import app from '../app.js';

use(chaiHttp);

describe('Current bookings routes', () => {
  let agent;

  before((done) => {
    agent = request.agent(app);
    agent
      .post('/api/auth/login')
      .send({ email: 'test@hotelplanner.com', password: 'password123' })
      .end((err, res) => {
        expect(res).to.have.status(200);
        done();
      });
  });

  after(() => {
    agent.close();
  });

  describe('GET /api/bookings', () => {
    it('gets the list of bookings', (done) => {
      agent.get('/api/bookings').end((err, res) => {
        expect(err).to.be.null;
        expect(res).to.have.status(200);
        expect(res).to.be.json;
        expect(res.body).to.be.an('array');
        res.body.forEach((booking) => {
          expect(booking).to.include.keys(
            'id',
            'name',
            'location',
            'checkIn',
            'checkOut',
            'description',
          );
        });
        done();
      });
    });

    it('responds 401 when not logged in', (done) => {
      request
        .execute(app)
        .get('/api/bookings')
        .end((err, res) => {
          expect(res).to.have.status(401);
          done();
        });
    });
  });

  describe('POST /api/bookings', () => {
    it('add new hotel to the bookings list', (done) => {
      const newBooking = {
        id: 'BOOK-TEST',
        name: 'Test Booking Hotel',
        location: 'Testville',
      };
      agent
        .post('/api/bookings')
        .send(newBooking)
        .end((err, res) => {
          expect(err).to.be.null;
          expect(res).to.have.status(200);
          expect(res.body).to.include({
            id: 'BOOK-TEST',
            name: 'Test Booking Hotel',
          });

          agent.get('/api/bookings').end((err2, list) => {
            const ids = list.body.map((b) => b.id);
            expect(ids).to.include('BOOK-TEST');
            done();
          });
        });
    });

    it('doesnt book same hotel twice', (done) => {
      const newBooking = {
        id: 'BOOK-TWICE',
        name: 'Double Booked Inn',
        location: 'Testville',
      };
      agent
        .post('/api/bookings')
        .send(newBooking)
        .end(() => {
          agent
            .post('/api/bookings')
            .send(newBooking)
            .end((err, res) => {
              expect(err).to.be.null;
              expect(res).to.have.status(200);
              expect(res.body.id).to.equal('BOOK-TWICE');

              agent.get('/api/bookings').end((err2, list) => {
                const matches = list.body.filter((b) => b.id === 'BOOK-TWICE');
                expect(matches).to.have.length(1);
                done();
              });
            });
        });
    });

    it('responds 400 when id or name is missing', (done) => {
      agent
        .post('/api/bookings')
        .send({ location: 'Nowhere' })
        .end((err, res) => {
          expect(res).to.have.status(400);
          expect(res.body).to.have.property('error');
          done();
        });
    });
  });

  it("doesn't show one user's bookings to another user", (done) => {
    const otherUser = request.agent(app);
    otherUser
      .post('/api/auth/login')
      .send({ email: '123@gmail.com', password: '123' })
      .end(() => {
        otherUser.get('/api/bookings').end((err, res) => {
          expect(res).to.have.status(200);
          const ids = res.body.map((b) => b.id);
          expect(ids).to.not.include('BOOK-TEST');
          otherUser.close();
          done();
        });
      });
  });

  describe('POST /api/bookings/:id', () => {
    it('updates the notes and dates of a booking', (done) => {
      const testBooking = {
        id: 'UPDATE-BOOKING',
        name: 'Update Test Hotel',
        location: 'Testville',
      };
      const changes = {
        description: 'Late check-in',
        checkIn: '2027-01-10',
        checkOut: '2027-01-14',
      };
      agent
        .post('/api/bookings')
        .send(testBooking)
        .end(() => {
          agent
            .post('/api/bookings/UPDATE-BOOKING')
            .send(changes)
            .end((err, res) => {
              expect(err).to.be.null;
              expect(res).to.have.status(200);
              expect(res.body).to.include(changes);

              agent.get('/api/bookings').end((err2, list) => {
                const booking = list.body.find(
                  (b) => b.id === 'UPDATE-BOOKING',
                );
                expect(booking).to.include(changes);
                done();
              });
            });
        });
    });

    it('responds 400 when notes or dates are an issue/missing', (done) => {
      agent
        .post('/api/bookings/UPDATE-BOOKING')
        .send({ description: 'only notes' })
        .end((err, res) => {
          expect(res).to.have.status(400);
          done();
        });
    });

    it('responds 404 for a booking that does not exist', (done) => {
      agent
        .post('/api/bookings/NOBOOKING')
        .send({ description: 'crash', checkIn: '', checkOut: '' })
        .end((err, res) => {
          expect(res).to.have.status(404);
          done();
        });
    });
  });

  describe('booking date validation', () => {
    it('rejects invalid dates when creating a booking', async () => {
      const dates = [
        { checkIn: '2027-01-12', checkOut: '2027-01-10' },
        { checkIn: '', checkOut: '2027-01-10' },
        { checkIn: '2027-01-10', checkOut: '' },
      ];

      for (const datesToTest of dates) {
        const response = await agent.post('/api/bookings').send({
          id: 'INVALID-DATE-BOOKING',
          name: 'Invalid Date Hotel',
          ...datesToTest,
        });
        expect(response).to.have.status(400);
      }
    });

    it('allows same-day bookings', async () => {
      const response = await agent.post('/api/bookings').send({
        id: 'SAME-DAY-BOOKING',
        name: 'Same Day Hotel',
        checkIn: '2027-01-10',
        checkOut: '2027-01-10',
      });
      expect(response).to.have.status(200);

      const updated = await agent.post('/api/bookings/SAME-DAY-BOOKING').send({
        description: '',
        checkIn: '2027-01-11',
        checkOut: '2027-01-11',
      });
      expect(updated).to.have.status(200);
    });

    it('rejects invalid dates when updating a booking', async () => {
      const created = await agent.post('/api/bookings').send({
        id: 'DATE-UPDATE-TEST',
        name: 'Date Update Hotel',
      });
      expect(created).to.have.status(200);

      const response = await agent.post('/api/bookings/DATE-UPDATE-TEST').send({
        description: '',
        checkIn: '2027-01-12',
        checkOut: '2027-01-10',
      });

      expect(response).to.have.status(400);
    });
  });

  describe('DELETE /api/bookings/:id', () => {
    it('removes a booking', (done) => {
      const testBooking = {
        id: 'DELETE-BOOKING',
        name: 'Delete Test Hotel',
        location: 'Testville',
      };
      agent
        .post('/api/bookings')
        .send(testBooking)
        .end(() => {
          agent.delete('/api/bookings/DELETE-BOOKING').end((err, res) => {
            expect(err).to.be.null;
            expect(res).to.have.status(200);
            expect(res.body).to.include({ id: 'DELETE-BOOKING' });

            agent.get('/api/bookings').end((err2, list) => {
              const ids = list.body.map((b) => b.id);
              expect(ids).to.not.include('DELETE-BOOKING');
              done();
            });
          });
        });
    });

    it('responds 404 for a booking that does not exist', (done) => {
      agent.delete('/api/bookings/NOBOOKING').end((err, res) => {
        expect(res).to.have.status(404);
        done();
      });
    });
  });

  describe('POST /api/bookings/:id/archive', () => {
    it('archives bookings with future or missing dates', async () => {
      const testBookings = [
        {
          id: 'ARCHIVE-FUTURE',
          name: 'Archive Hotel',
          checkIn: '2099-12-30',
          checkOut: '2099-12-31',
        },
        {
          id: 'ARCHIVE-NO-DATE',
          name: 'Archive Hotel',
          checkIn: '',
          checkOut: '',
        },
      ];

      for (const booking of testBookings) {
        const created = await agent.post('/api/bookings').send(booking);
        expect(created).to.have.status(200);

        const response = await agent.post(
          `/api/bookings/${booking.id}/archive`,
        );
        expect(response).to.have.status(200);
      }

      const bookings = await agent.get('/api/bookings');
      const ids = bookings.body.map((booking) => booking.id);

      expect(ids).to.not.include('ARCHIVE-FUTURE');
      expect(ids).to.not.include('ARCHIVE-NO-DATE');

      const stays = await agent.get('/api/profile/stays');
      expect(
        stays.body.find((stay) => stay.hotelId === 'ARCHIVE-FUTURE').date,
      ).to.equal('2099-12-31');

      expect(
        stays.body.find((stay) => stay.hotelId === 'ARCHIVE-NO-DATE').date,
      ).to.equal(new Date().toISOString().slice(0, 10));
    });

    it('does not archive another user’s booking', async () => {
      await agent
        .post('/api/bookings')
        .send({ id: 'ARCHIVE-PRIVATE', name: 'Private Hotel' });
      const otherUser = request.agent(app);
      await otherUser
        .post('/api/auth/login')
        .send({ email: '123@gmail.com', password: '123' });
      const response = await otherUser.post(
        '/api/bookings/ARCHIVE-PRIVATE/archive',
      );
      expect(response).to.have.status(404);
      const bookings = await agent.get('/api/bookings');
      expect(bookings.body.map((booking) => booking.id)).to.include(
        'ARCHIVE-PRIVATE',
      );
      otherUser.close();
      await agent.delete('/api/bookings/ARCHIVE-PRIVATE');
    });

    it('requires authentication', async () => {
      const response = await request
        .execute(app)
        .post('/api/bookings/ARCHIVE-PRIVATE/archive');
      expect(response).to.have.status(401);
    });
  });

  describe('completed bookings are moved to stayed', () => {
    it('removes a past booking from /api/bookings and adds it to /api/profile/stays', async () => {
      await agent
        .post('/api/bookings')
        .send({ id: 'PAST-BOOKING', name: 'Past Hotel', location: 'NYC' });
      await agent
        .post('/api/bookings/PAST-BOOKING')
        .send({
          description: 'Past stay',
          checkIn: '2020-01-01',
          checkOut: '2020-01-05',
        });

      const bookingsResponse = await agent.get('/api/bookings');
      expect(bookingsResponse).to.have.status(200);
      expect(bookingsResponse.body.map((b) => b.id)).to.not.include(
        'PAST-BOOKING',
      );

      const staysRes = await agent.get('/api/profile/stays');
      expect(staysRes).to.have.status(200);
      expect(staysRes.body.some((s) => s.hotelId === 'PAST-BOOKING')).to.equal(
        true,
      );
    });
  });
});

import { use, expect } from 'chai';
import { default as chaiHttp, request } from 'chai-http';
import app from '../app.js';

use(chaiHttp);

describe('Saved hotels routes', () => {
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

  describe('GET /api/saved', () => {
    it('gets the list of hotel', (done) => {
      agent
        .get('/api/saved')
        .end((err, res) => {
          expect(err).to.be.null;
          expect(res).to.have.status(200);
          expect(res).to.be.json;
          expect(res.body).to.be.an('array');
          res.body.forEach((hotel) => {
            expect(hotel).to.include.keys(
              'id',
              'name',
              'location',
              'date',
              'description',
            );
          });
          done();
        });
    });

    it('responds 401 when not logged in', (done) => {
      request
        .execute(app)
        .get('/api/saved')
        .end((err, res) => {
          expect(res).to.have.status(401);
          done();
        });
    });
  });

  describe('POST /api/saved', () => {
    it('add new hotel to the saved list', (done) => {
      const newHotel = {
        id: 'testy-tester-hotel',
        name: 'The Big Egg',
        location: 'Smallville, Kansas',
      };
      agent
        .post('/api/saved')
        .send(newHotel)
        .end((err, res) => {
          expect(err).to.be.null;
          expect(res).to.have.status(200);
          expect(res.body).to.include({
            id: 'testy-tester-hotel',
            name: 'The Big Egg',
          });

          //check if add is successfull
          agent
            .get('/api/saved')
            .end((err2, res) => {
              const ids = res.body.map((h) => h.id);
              expect(ids).to.include('testy-tester-hotel');
              done();
            });
        });
    });

    it('doesnt add same hotel twice', (done) => {
      const newHotel = {
        id: 'SUPERCHURRO',
        name: 'Churrovania',
        location: 'New York, New York',
      };
      agent
        .post('/api/saved')
        .send(newHotel)
        .end(() => {
          agent
            .post('/api/saved')
            .send(newHotel)
            .end((err, res) => {
              expect(err).to.be.null;
              expect(res).to.have.status(200);
              expect(res.body.id).to.equal('SUPERCHURRO');
              agent
                .get('/api/saved')
                .end((err2, list) => {
                  const matches = list.body.filter(
                    (h) => h.id === 'SUPERCHURRO',
                  );
                  expect(matches).to.have.length(1);
                  done();
                });
            });
        });
    });

    it('responds 400 when id or name is missing', (done) => {
      agent
        .post('/api/saved')
        .send({ location: 'Nowhere' })
        .end((err, res) => {
          expect(res).to.have.status(400);
          expect(res.body).to.have.property('error');
          done();
        });
    });

    it("doesn't show one user's saved hotel to another user", (done) => {
      const otherUser = request.agent(app);
      otherUser
        .post('/api/auth/login')
        .send({ email: '123@gmail.com', password: '123' })
        .end(() => {
          otherUser
            .get('/api/saved')
            .end((err, res) => {
              expect(res).to.have.status(200);
              const ids = res.body.map((h) => h.id);
              expect(ids).to.not.include('testy-tester-hotel');
              otherUser.close();
              done();
            });
        });
    });
  });

  describe('POST /api/saved/:id', () => {
    it('updates the description of a saved hotel', (done) => {
      const testHotel = {
        id: 'UPDATE-ME',
        name: 'Update test motel',
        location: 'Testville',
      };
      agent
        .post('/api/saved')
        .send(testHotel)
        .end(() => {
          agent
            .post('/api/saved/UPDATE-ME')
            .send({ description: 'Updated by a test' })
            .end((err, res) => {
              expect(err).to.be.null;
              expect(res).to.have.status(200);
              expect(res.body).to.have.property(
                'description',
                'Updated by a test',
              );

              agent
                .get('/api/saved')
                .end((err2, list) => {
                  const hotel = list.body.find((h) => h.id === 'UPDATE-ME');
                  expect(hotel.description).to.equal('Updated by a test');
                  done();
                });
            });
        });
    });

    it('responds 400 when description is an issue/missing', (done) => {
      agent
        .post('/api/saved/UPDATE-ME')
        .send({})
        .end((err, res) => {
          expect(res).to.have.status(400);
          done();
        });
    });

    it('responds 404 for a hotel that is not saved', (done) => {
      agent
        .post('/api/saved/NOHOTEL')
        .send({ description: 'crash' })
        .end((err, res) => {
          expect(res).to.have.status(404);
          done();
        });
    });
  });

  describe('DELETE /api/saved/:id', () => {
    it('removes a saved hotel', (done) => {
      const testHotel = {
        id: 'DELETE-ME',
        name: 'Delete Test Inn',
        location: 'Testville',
      };
      agent
        .post('/api/saved')
        .send(testHotel)
        .end(() => {
          agent
            .delete('/api/saved/DELETE-ME')
            .end((err, res) => {
              expect(err).to.be.null;
              expect(res).to.have.status(200);
              expect(res.body).to.include({ id: 'DELETE-ME' });

              agent
                .get('/api/saved')
                .end((err2, list) => {
                  const ids = list.body.map((h) => h.id);
                  expect(ids).to.not.include('DELETE-ME');
                  done();
                });
            });
        });
    });

    it('responds 404 for a hotel that is not saved', (done) => {
      agent
        .delete('/api/saved/KJSJNJDSF')
        .end((err, res) => {
          expect(res).to.have.status(404);
          done();
        });
    });
  });
});

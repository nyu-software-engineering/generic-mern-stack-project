import { use, expect } from 'chai';
import { default as chaiHttp, request } from 'chai-http';
import app from '../app.js';

use(chaiHttp);

describe('Hotel routes', () => {
  describe('GET /api/hotels/:id', () => {
    it('gets a hotel by its id', (done) => {
      request
        .execute(app)
        .get('/api/hotels/1')
        .end((err, res) => {
          expect(err).to.be.null;
          expect(res).to.have.status(200);
          expect(res).to.be.json;
          expect(res.body.hotel).to.include({
            id: '1',
            name: 'The Grand Hotel',
          });
          done();
        });
    });

    it('responds 404 for a hotel that does not exist', (done) => {
      request
        .execute(app)
        .get('/api/hotels/KJSJNJDSF')
        .end((err, res) => {
          expect(res).to.have.status(404);
          expect(res.body).to.have.property('error');
          done();
        });
    });

    it('responds 404 for a google hotel when there is no api key', (done) => {
      request
        .execute(app)
        .get('/api/hotels/google-abc123')
        .end((err, res) => {
          expect(res).to.have.status(404);
          done();
        });
    });
  });

  describe('GET /api/hotels/search', () => {
    it('gets the hotels that match the search', (done) => {
      request
        .execute(app)
        .get('/api/hotels/search?q=new%20york')
        .end((err, res) => {
          expect(err).to.be.null;
          expect(res).to.have.status(200);
          expect(res.body.hotels).to.be.an('array');
          expect(res.body.hotels).to.have.length.above(0);
          res.body.hotels.forEach((hotel) => {
            const text = `${hotel.name} ${hotel.location}`.toLowerCase();
            expect(text).to.include('new york');
          });
          done();
        });
    });

    it('gets an empty list when no hotel matches', (done) => {
      request
        .execute(app)
        .get('/api/hotels/search?q=KJSJNJDSF')
        .end((err, res) => {
          expect(res).to.have.status(200);
          expect(res.body.hotels).to.deep.equal([]);
          done();
        });
    });
  });
});
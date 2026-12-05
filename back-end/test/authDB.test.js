import { expect } from 'chai';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import app from '../app.js';
import User from '../models/users.js';

const getTokenCookie = (res) => {
  const cookie = (res.headers['set-cookie'] || []).find((c) => c.startsWith('token='));
  return cookie;
};

const getTokenValue = (res) => {
    const cookie = getTokenCookie(res);
    return cookie ? cookie.split(';')[0].replace('token=', '') : undefined;
};

const testUser = {
    username: 'testuser',
    email: 'test@hotelplanner.com',
    password: 'password123',
};

describe('Authentication API', function () {
    describe('POST /api/auth/signup', function () {
        it('saves the user to the database with a hashed password', async function () {
            const response = await request(app)
                .post('/api/auth/signup')
                .send({ username: 'HashCheck', email: 'HashCheck@Example.com', password: 'plaintext123' });
            expect(response.status).to.equal(201);
            expect(response.body.message).to.equal('Sign up successful');

            const saved = await User.findOne({ email: 'hashcheck@example.com' });
            expect(saved).to.exist;
            expect(saved.username).to.equal('hashcheck');
            expect(saved.passwordHash).to.not.equal('plaintext123');
            expect(await bcrypt.compare('plaintext123', saved.passwordHash)).to.equal(true);
        });

        it('rejects a duplicate email regardless of case', async function () {
            const response = await request(app)
                .post('/api/auth/signup')
                .send({ username: 'anotheruser', email: 'TEST@HOTELPLANNER.COM', password: 'password123' });
            expect(response.status).to.equal(400);
            expect(response.body.error).to.equal('An account with that email already exists');
        });

        it('does not return the password hash in the response', async function () {
            const response = await request(app)
                .post('/api/auth/signup')
                .send({ username: 'nohash', email: 'nohash@hotelplanner.com', password: 'password123' });
            expect(response.status).to.equal(201);
            expect(response.body.user).to.not.have.property('passwordHash');
            expect(response.body.user).to.not.have.property('password');
        });
    });

    describe('POST /api/auth/login', function () {  
        it ('sets an httpOnly cookie with a JWT on successful login', async function () {
            const response = await request(app)
                .post('/api/auth/login')
                .send({ email: testUser.email, password: testUser.password });

            expect(response.status).to.equal(200);
            expect(response.body.message).to.equal('Login successful');

            const tokenCookie = getTokenCookie(response);
            expect(tokenCookie).to.exist;
            expect(tokenCookie).to.include('HttpOnly');

            const tokenValue = getTokenValue(response);
            const decoded = jwt.verify(tokenValue, process.env.JWT_SECRET);
            expect(decoded.username).to.equal(testUser.username);
            expect(decoded.email).to.equal(testUser.email);
        });

        it ('logs in when the email has different casing', async function () {
            const response = await request(app)
                .post('/api/auth/login')
                .send({ email: 'test@hotelplanner.COM     ', password: testUser.password });

            expect(response.status).to.equal(200);
            expect(response.body.message).to.equal('Login successful');
        });

        it ('rejects login with incorrect password', async function () {
            const response = await request(app)
                .post('/api/auth/login')
                .send({ email: testUser.email, password: 'wrongpassword' });

            expect(response.status).to.equal(401);
            expect(response.body.error).to.equal('Invalid email or password');
        });

        it ('does not set a cookie on failed login', async function () {
            const response = await request(app)
                .post('/api/auth/login')
                .send({ email: testUser.email, password: 'wrongpassword' });

            const tokenCookie = getTokenCookie(response);
            expect(tokenCookie).to.be.undefined;
        });
    });

    describe('GET /api/auth/me middleware', function () {
        it ('rejects token signed with wrong secret', async function () {
            const token = jwt.sign({ username: testUser.username }, 'wrong-secret', { expiresIn: '1h' });
            const response = await request(app)
                .get('/api/auth/me')
                .set('Cookie', `token=${token}`);

            expect(response.status).to.equal(401);
            expect(response.body.error).to.equal('Not authenticated');
        });

        it ('rejects expired token', async function () {
            const token = jwt.sign({ username: testUser.username }, process.env.JWT_SECRET, { expiresIn: '-1s' });
            const response = await request(app)
                .get('/api/auth/me')
                .set('Cookie', `token=${token}`);

            expect(response.status).to.equal(401);
            expect(response.body.error).to.equal('Not authenticated');
        });

        it ('rejects valid token for user that no longer exists', async function () {
            const token = jwt.sign({ username: 'deleteduser' }, process.env.JWT_SECRET, { expiresIn: '1h' });
            const response = await request(app)
                .get('/api/auth/me')
                .set('Cookie', `token=${token}`);

            expect(response.status).to.equal(401);
            expect(response.body.error).to.equal('Not authenticated');
        });
    });

    describe('password reset in MongoDB', function () {
        it ('stores reset token and clears it after use', async function () {
            const response = await request(app)
                .post('/api/auth/forgot-password')
                .send({ email: testUser.email });

            expect(response.status).to.equal(200);
            const resetToken = response.body.devToken;
            expect(resetToken).to.be.a('string');

            const user = await User.findOne({ email: testUser.email });
            expect(user.resetToken).to.equal(resetToken);
            expect(user.resetTokenExpires.getTime()).to.be.greaterThan(Date.now());

            // reset to the same password, so later tests can still log in as testUser
            const resetResponse = await request(app)
                .post('/api/auth/reset-password')
                .send({ token: resetToken, newPassword: testUser.password });

            expect(resetResponse.status).to.equal(200);

            // the token should be cleared so it can't be used again
            const updatedUser = await User.findOne({ email: testUser.email });
            expect(updatedUser.resetToken).to.be.undefined;
            expect(updatedUser.resetTokenExpires).to.be.undefined;
        });
    });

    describe('database 500 error', function () {
        it ('returns a 500 error when the database fails at login', async function () {
            const realFindOne = User.findOne;
            User.findOne = () => Promise.reject(new Error('db down'));

            try {
                const response = await request(app)
                    .post('/api/auth/login')
                    .send({ email: testUser.email, password: testUser.password });

                expect(response.status).to.equal(500);
                expect(response.body.error).to.equal('Login failed');
            } finally {
                User.findOne = realFindOne;
            }
        });
    });
});

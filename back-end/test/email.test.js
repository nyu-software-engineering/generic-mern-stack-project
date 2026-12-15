import { expect } from 'chai';
import request from 'supertest';
import app from '../app.js';
import User from '../models/users.js';
import { sendEmail, transporter } from '../src/mailer.js';

describe('Email Sending', function () {
    const realSendMail = transporter.sendMail;
    let sent;
    const email = 'email_test@example.com';

    // create test user
    before(async function () {
        await request(app)
            .post('/api/auth/signup')
            .send({ username: 'email_test', email, password: 'password123' });
    });

    beforeEach(function () {
        sent = [];
        process.env.NODE_ENV = 'development';
        transporter.sendMail = async function (mailOptions) {
            sent.push(mailOptions);
            return { messageId: 'test-message-id' };
        }
    });
    
    afterEach(function () {
        transporter.sendMail = realSendMail;
        process.env.NODE_ENV = 'test';
    });

    describe('forgot-password email', function () {
        it('sends a reset email to registered user', async function () {
            const response = await request(app)
        .post('/api/auth/forgot-password')
        .send({ email });

        expect(response.status).to.equal(200);

        const user = await User.findOne({ email });

        expect(sent).to.have.length(1);
        expect(sent[0]).to.have.property('to', email);
        expect(sent[0]).to.have.property('subject', 'Hotel Planner Password Reset');
        expect(sent[0].html).to.include(`/reset-password?token=${user.resetToken}`);
    });

        it('skips sending email in test environment', async function () {
            process.env.NODE_ENV = 'test';
            const result = await sendEmail('reciver@g.com', 'Subject', '<p>Test</p>');
            
            expect(result).to.have.property('skipped', true);
            expect(sent).to.have.length(0);
        });

        it('does not send email to unregistered user', async function () {
            const response = await request(app)
                .post('/api/auth/forgot-password')
                .send({ email: 'random@hotelplanner.com' });

            expect(response.status).to.equal(200);
            expect(response.body.message).to.equal('If an account exists for that email, a reset link has been sent.');
            expect(sent).to.be.empty;
        });

        it('still responds with success message even if email sending fails', async function () {
            transporter.sendMail = async function () {
                throw new Error('SMTP error');
            };
            const realConsoleError = console.error;
            console.error = () => {};

            try {
                const response = await request(app)
                    .post('/api/auth/forgot-password')
                    .send({ email });

                expect(response.status).to.equal(200);
                expect(response.body.message).to.equal('If an account exists for that email, a reset link has been sent.');
                const user = await User.findOne({ email });
                expect(user).to.exist;
                expect(user.resetToken).to.be.a('string');
            } finally {
                console.error = realConsoleError;
            }
        });
    });
});
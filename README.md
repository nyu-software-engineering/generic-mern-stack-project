# CampusMart
## About This Project
**CampusMart** is a **student-to-student** service marketplace where students can offer their skills and find help from other students.

Our goal is to **connect students** who need help with students who can provide it. For example, if a student needs tutoring for a specific course but cannot attend the official tutoring sessions due to scheduling conflicts, they can use **CampusMart** to find other students who offer tutoring for that course.

Through **CampusMart**, we hope to give students **more opportunities** to find the help they need while allowing service providers to improve their skills, gain experience, and potentially build their early careers.

## Product Vision and MVP
Our vision is to **create a convenient platform** where students can share their talents and help each other within the university community.

For our MVP, we plan to focus on the following features:

1. Student Accounts: Allow students to register, sign in, verify their university email, and manage their profiles.

2. Service Listings: Allow students to create, edit, and manage service listings with descriptions, prices, and availability.

3. Service Discovery: Allow students to browse services by category, search for specific services, and filter or sort results.

4. Booking System: Allow students to request services, manage bookings, and accept or decline requests as service providers.

5. Reviews and Ratings: Allow students to leave reviews, ratings, and comments about services.

## Team Members
* Jean Park - [JunJunHue](https://github.com/JunJunHue)
* Rui Dong - [RuiDong1](https://github.com/RuiDong1)
* Colin Sung - [js10839](https://github.com/js10839)
* James Huang - [JamesHuang2004](https://github.com/JamesHuang2004)
* Jack Jiang - [jack-k-jiang](https://github.com/jack-k-jiang)

## How We Come Up With The Team
None of our team members originally proposed this project. However, after several team meetings and discussions, we decided to work on CampusMart together.

During these meetings, we discussed and finalized our main goals, target users, and initial features. We also established our team collaboration guidelines.

For more information about our team workflow and contribution guidelines, please refer to our [Contributing.md](./CONTRIBUTING.md)

## Project Setup
As part of our initial project setup, our team has:

1. Set up the shared GitHub repository.
2. Started updating project documentation, including README.md and CONTRIBUTING.md.
3. Organized GitHub Issues and labels for project management.
4. Discussed the initial project requirements and features.

## Project building and testing
To run the back-end, install Node.js and npm, then run:

```bash
cd back-end
npm install
npm run dev
```

Create a `.env` file inside `back-end` before starting the server:

MONGODB_URI=your_mongodb_atlas_connection_string
JWT_SECRET=your_jwt_secret

Use the team's MongoDB Atlas connection string.

The server will be available at http://localhost:3000. To run it without automatic restarts, use `npm start` instead of `npm run dev`.

## Live Deployment

CampusMart is deployed on a DigitalOcean Droplet.

[Access CampusMart](http://104.248.5.102:3000)


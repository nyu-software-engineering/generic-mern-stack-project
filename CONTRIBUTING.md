# Contributing to Jargonot

Thanks for contributing to Jargonot! Contributions should support Jargonot's goal of helping students explore research and understand papers outside their field.

## Team norms
Please collaborate in line with our team norms!

### Team values
Our team mainly communicates through Discord. Members who needs help should immediately seek for help from the rest of the team. If conflicts or disagreements are found, the issues will be addressed and discussed in the next standup meeting. 

Team members are expected to respond within 6 hours upon receiving messages directed at them.

### Sprint cadence
Each of our sprint takes two weeks.

### Daily standups
Daily standups occur every Monday and Wednesday at 9:00 AM, and Friday at 12:00 PM. Members are expected to be present synchronously, and members will not cover for other members who do not participate. A member who makes no progress on a task for two standups or more in a row will be reported to management.

### Coding standards
TBD

## Git workflow
Jargonot follows the Git feature-branch workflow. To make changes, contributors should:
1. Pull from the master branch
2. Create a local branch with a name that identifies its task
3. Make and commit changes locally. A feature branch should live no more than 3 days to prevent merge hells.
4. Merge with the latest trunk branch and push branch to remote repository.
5. Issue a pull request and wait for a peer review.

## What to contribute
Jargonot welcomes contributions that help students and researchers discover relevant papers and understand research outside their field. 

To get started, check the project task board for available `tasks` or `spikes` and choose work that fits your experience. If you find a bug or have an improvement in mind that is not already tracked, share it with the team first so you can agree on the scope and avoid duplicating work. For larger or user-visible changes, discuss the proposal with the team before implementation.

Keep contributions focused, explain the problem they solve and include relevant tests or documentation updates. In your pull request, please summarize the change and how you implemented it.

## Local environment

To set up the local enviornment, first clone the repository.
```
git clone https://github.com/agile-students-fall2026/generic-mern-stack-project-jargonot.git
cd generic-mern-stack-project-jargonot
```
Then, install/update the npm packages needed for both frontend and backend.

```
cd front-end
npm install
cd ../back-end
npm install
```

For backend deployment, you need to set up your .env file:
1. Duplicate the `.env.example` file located in the `back-end` folder, and rename it to `.env`.
2. Set up your Mockaroo account.
    - Create a Mockaroo account if you haven't already.
    - Open [our shared schema](https://mockaroo.com/befa3120) and clone/save it to your account.
    - Create a Mock API endpoint called jargonot_research_articles and add this:
    ```
    schema "Jargonot Research Articles"
    generate 20
    ```
    - You can check your `MOCKAROO_API_KEY` and `MOCKAROO_API_URL` on your API page.
3. Fill in the fields of the `.env` file according to your Mockaroo info.

... TBD

## Building and testing

To deploy and test Jargonot locally, first clone this repo:
```
git clone https://github.com/agile-students-fall2026/generic-mern-stack-project-jargonot.git
cd generic-mern-stack-project-jargonot
```

Then, enter the backend:
```
cd back-end
```

For backend deployment, you need to set up your .env file:
1. Duplicate the `.env.example` file located in the `back-end` folder, and rename it to `.env`. For graders, please skip all below and use the `.env` file we provide in our team channel.
2. Set up your Mockaroo account.
    - Create a Mockaroo account if you haven't already.
    - Open [our shared schema](https://mockaroo.com/befa3120) and clone/save it to your account.
    - Create a Mock API endpoint called jargonot_research_articles and add this:
    ```
    schema "Jargonot Research Articles"
    generate 20
    ```
    - You can check your `MOCKAROO_API_KEY` and `MOCKAROO_API_URL` on your API page.
3. Connect to our MongoDB database for `MONGODB_URI`. For security, please contact our team directly for more details.
4. Log in to [OpenAI API Platform](https://platform.openai.com/api-keys). Click on "Create new secret key" to generate a new API key, and paste it as `OPENAI_API_KEY`.
5. Open a terminal. Execute:
    ```
    node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
    ```
    to generate a JWT secret key. Paste it into `JWT_SECRET`.

Use npm to install packages and start connection:
```
npm install
npm start
```

In a new terminal, navigate to the frontend:
```
cd front-end
```

Then use npm to install packages and run the app:
```
npm install
npm run dev
```

### Testing
From the `back-end` directory, run `npm test`.
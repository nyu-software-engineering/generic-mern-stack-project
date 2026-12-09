import './BountyChoice.css'
import { Link } from 'react-router-dom'
import { useState, useEffect } from 'react'
import Confirmation from './Confirmation'
import Camera from './Camera'

const BountyChoice = (props) => {
    const [bounty, setBounty] = useState('')
    const [choices, setChoices] = useState([])
    const [choiceSearch, setChoiceSearch] = useState('')
    const [personChosen, setPersonChosen] = useState('')
    const [isSubmitted, setIsSubmitted] = useState(false)
    const [hasBounty, setHasBounty] = useState(false)
    const [showCamera, setShowCamera] = useState(false)

    // the bounty amount is taken from data of the post the user came from
    // where they clicked resolve
    useEffect(() => {
        const index = props.postsData.findIndex(
            (post) => post.id === props.curr
        )
        const post = props.postsData[index]
        if (!post) return

        setBounty(post.bounty)
        setHasBounty(post.includeBounty)
        // update conversations
        props.fetchConversations()
    }, [])

    useEffect(() => {
        // take list of bounty choices based on conversations
        const myConvos = props.conversations.filter((convo) =>
            convo.owners.includes(props.currentUser.email)
        )
        const convos = myConvos.filter(
            (convo, index, self) =>
                index ===
                self.findIndex((c) =>
                    c.owners.includes(
                        convo.owners.find(
                            (owner) => owner !== props.currentUser.email
                        )
                    )
                )
        )
        setChoices(convos)
    }, [props.conversations])

    const chose = (name) => {
        if (name === personChosen) {
            setPersonChosen('')
        } else {
            setPersonChosen(name)
        }
    }

    // when submitting form button, save the user who was chosen to receive the bounty
    const submitForm = async (e) => {
        e?.preventDefault()

        // keep the post in the user's history before removing it from the feed
        const index = props.postsData.findIndex(
            (post) => post.id === props.curr
        )
        const post = props.postsData[index]
        await fetch('/api/posts/resolved', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: post.email,
                title: post.title,
                category: post.category,
                location: post.location,
                date: post.date,
            }),
        }).catch((err) => console.error(err))

        // resolving the post is equivalent to deleting the post, so same
        // code here
        const res = await fetch(`/api/posts/${post.id}`, {
            method: 'DELETE',
        })
        if (!res.ok) throw new Error('Failed to resolve post')
        await props.fetchPosts()

        // show confirmation notice afterwards
        setIsSubmitted(true)
        setShowCamera(false)
    }

    const makeChoice = async (e) => {
        e.preventDefault()

        if (!hasBounty) {
            submitForm()
        } else {
            setShowCamera(true)
        }
    }

    const filtered = choices.filter((c) => {
        const otherIndex = c.owners[0] === props.currentUser.email ? 1 : 0
        return c.username[otherIndex]
            .toLowerCase()
            .includes(choiceSearch.toLowerCase())
    })

    return (
        <div className="bountyChoice">
            {hasBounty && (
                <>
                    {!isSubmitted && !showCamera && (
                        <h1>Choose Bounty Receiver</h1>
                    )}
                    {!isSubmitted && !showCamera && (
                        <p className="text">
                            Among the people you have messaged, you may select
                            who will receive the bounty you have set. Selecting
                            them will notify them immediately.
                        </p>
                    )}
                    {!isSubmitted && !showCamera && (
                        <div className="bountyDisplay">
                            <h2>Bounty</h2>
                            <p>${bounty}</p>
                        </div>
                    )}

                    {!isSubmitted && !showCamera && (
                        <div className="bountyChoiceSearch">
                            <label htmlFor="choiceSearch">Search choices</label>
                            <input
                                id="choiceSearch"
                                type="text"
                                placeholder="Search students"
                                value={choiceSearch}
                                onChange={(e) =>
                                    setChoiceSearch(e.target.value)
                                }
                            />
                        </div>
                    )}

                    {!isSubmitted && !showCamera && (
                        <div className="choices">
                            {filtered.map((choice) => (
                                <button
                                    key={choice.id}
                                    className={
                                        personChosen ===
                                        (choice.owners[0] ===
                                        props.currentUser.email
                                            ? choice.owners[1]
                                            : choice.owners[0])
                                            ? 'active'
                                            : 'choice'
                                    }
                                    onClick={() =>
                                        chose(
                                            choice.owners[0] ===
                                                props.currentUser.email
                                                ? choice.owners[1]
                                                : choice.owners[0]
                                        )
                                    }
                                >
                                    <img
                                        className="pfp"
                                        src={
                                            choice.owners[0] ===
                                            props.currentUser.email
                                                ? choice.pfp[1]
                                                : choice.pfp[0]
                                        }
                                        alt=""
                                    />
                                    <p className="name">
                                        {choice.owners[0] ===
                                        props.currentUser.email
                                            ? choice.username[1]
                                            : choice.username[0]}
                                    </p>
                                </button>
                            ))}
                        </div>
                    )}
                </>
            )}

            {!hasBounty && (
                <>
                    {!isSubmitted && <h1>No Bounty to Award</h1>}
                    {!isSubmitted && (
                        <p className="text">
                            Are you sure you want to resolve?
                        </p>
                    )}
                </>
            )}

            {!isSubmitted && !showCamera && (
                <form onSubmit={makeChoice}>
                    <button
                        type="submit"
                        id={!personChosen && hasBounty ? 'disabled' : 'submit'}
                        disabled={!personChosen && hasBounty}
                    >
                        Confirm
                    </button>
                </form>
            )}
            {showCamera && <h1>Scan QR Code for Payment</h1>}
            {showCamera && (
                <p className="text">
                    Please meet with the other user in-person to facilitate the
                    hand-off of items and to complete the bounty payment. Be
                    cautious when scanning QR codes from other users!
                </p>
            )}
            {showCamera && <Camera submitForm={submitForm} />}
            {/* return to post user came from; for now, as we don't have post view screen,
            this is going to route to home */}
            {!isSubmitted && (
                <Link
                    className="link"
                    id="cancel"
                    to="/"
                    style={{ textDecoration: 'none' }}
                >
                    Cancel
                </Link>
            )}
            {isSubmitted && (
                <Confirmation
                    title={`Post Resolved!`}
                    message={`Your post has been marked as resolved.`}
                    viewPost={false}
                />
            )}
        </div>
    )
}

export default BountyChoice

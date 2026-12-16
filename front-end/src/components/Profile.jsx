import {useEffect, useState} from "react"
import {Link} from "react-router-dom"
import "./Profile.css"

const Profile = ({user}) => {
    const [posts, setPosts] = useState([])
    const [postMessage, setPostMessage] = useState("Loading posts...")
    const username = user.login.username

    useEffect(() => {
        const controller = new AbortController()
        fetch(`/api/posts?search=${encodeURIComponent(username)}`, {
            headers: { Authorization: `Bearer ${sessionStorage.getItem("hobbyhubToken")}` },
            signal: controller.signal
        })
            .then(response => {
                if (!response.ok) throw new Error("Unable to load posts")
                return response.json()
            })
            .then(data => {
                const myPosts = data.filter(post => post.username === username)
                setPosts(myPosts)
                setPostMessage(myPosts.length ? "" : "No posts yet.")
            })
            .catch(error => {
                if (error.name !== "AbortError") setPostMessage("Unable to load posts.")
            })
        return () => controller.abort()
    }, [username])

    const fullName = `${user.name.first} ${user.name.last}`
    const pictureSrc = user.picture.large.startsWith("/")
    ? user.picture.large
    : user.picture.large
    
    return (
        <main className = "profile-page">

            <section className="profile-content">
                <div className ="profile-top">
                    <img
                      className="profile-picture"
                      src={pictureSrc}
                      alt={`${fullName}'s profile`}
                      />
                      <Link
                        to="/profile/settings"
                        className="profile-settings-link"
                        aria-label="Profile settings"
                        >    
                             ⚙
                        </Link>
                </div>
                <h1 className="profile-name">{fullName}</h1>
                <p className="profile-username"> @{user.login.username}</p>

                <section className="profile-hobbies">
                    <h2 className="profile-section-title">Hobbies</h2>
                    {user.hobbies && user.hobbies.length > 0 ?(
                        <ul className="profile-hobby-list">
                            {user.hobbies.map(hobby =>(
                                <li className="profile-hobby-item" key={hobby}>
                                    {hobby}
                                </li>
                            ))}
                        </ul>
                    ):(
                      <p className="profile-empty-hobbies">
                        No hobbies added yet. Please add the hobbies your intrested in on the settings page.
                    </p>   
                    )}
                </section>

                <Link 
                  to="/profile/settings"
                  className="profile-edit-button"
                  >
                    Edit Profile
                  </Link>
                  
                    <Link
                    to="/my-hobbies"
                    className="profile-activities-button"
                  >
                    My Activities
                  </Link>

                  <section className="profile-posts">
                    <h2 className="profile-posts-title">Posts</h2>
                    {postMessage && <p className="profile-empty-hobbies">{postMessage}</p>}
                    <div className="profile-post-grid">
                        {posts.map(post => post.image ? (
                            <img
                              key={post.id}
                              className="profile-post-image"
                              src={post.image}
                              alt={post.caption}
                            />
                        ) : (
                            <p key={post.id} className="post-caption" style={{overflowWrap: "anywhere"}}>
                                {post.caption}
                            </p>
                        ))}
                    </div>
                  </section>
            </section>

        </main>
    )
}

export default Profile
